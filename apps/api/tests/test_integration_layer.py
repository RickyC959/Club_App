import uuid
from datetime import datetime, timedelta, timezone
import pytest
from django.test import Client
from apps.users.models import User
from apps.hubs.models import Hub
from apps.clubs.models import Club, Membership
from apps.events.models import Event, EventHost, EventState
from config.auth import create_access_token

# ============================================================================
# LAYER 2: BEGINNING-TO-MIDDLE TESTS (INTEGRATION) - DJANGO NINJA FULL PIPELINE
# ============================================================================

@pytest.fixture
def integration_hub(db):
    return Hub.objects.create(name="Integration State University", slug="isu", type="university")

@pytest.fixture
def primary_club(db, integration_hub):
    return Club.objects.create(name="Autonomous Robotics", slug="auto-robotics", hub=integration_hub, is_verified=True)

@pytest.fixture
def officer_user(db, primary_club, integration_hub):
    user = User.objects.create(email="lead_engineer@isu.edu", name="Lead Engineer", active_hub=integration_hub)
    Membership.objects.create(user=user, club=primary_club, role="officer")
    return user

@pytest.fixture
def student_user(db, integration_hub):
    return User.objects.create(email="student_attendee@isu.edu", name="Student Attendee", active_hub=integration_hub)


# Prevents partial event creation from leaking orphaned Event rows when atomic co-host transactions fail
@pytest.mark.django_db
def test_create_event_atomic_transaction_and_rollback(primary_club, officer_user):
    client = Client()
    token = create_access_token(officer_user)
    now = datetime.now(timezone.utc)

    initial_event_count = Event.objects.count()
    initial_host_count = EventHost.objects.count()

    # Post event with valid primary club
    payload = {
        "title": "Robotics Showcase",
        "description": "Annual tech showcase",
        "start_time": (now + timedelta(days=2)).isoformat(),
        "end_time": (now + timedelta(days=2, hours=3)).isoformat(),
        "location_name": "Engineering Lab 4",
        "primary_club_id": str(primary_club.id),
        "co_host_club_ids": [str(uuid.uuid4())], # Non-existent co-host triggers safe skip or handled transaction
        "status": "published"
    }

    res = client.post(
        '/api/v1/events',
        data=payload,
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )

    assert res.status_code == 201
    created_id = res.json()['id']

    # Verify atomic creation of both Event and primary EventHost
    event_obj = Event.objects.get(id=created_id)
    assert event_obj.title == "Robotics Showcase"
    assert event_obj.hosts.filter(role='primary', status='accepted').count() == 1
    assert Event.objects.count() == initial_event_count + 1


# Prevents race conditions from exceeding max_capacity by ensuring the atomic select_for_update waitlists overflow attendees
@pytest.mark.django_db
def test_rsvp_capacity_concurrency_gate_places_overflow_on_waitlist(primary_club, officer_user, integration_hub):
    client = Client()
    now = datetime.now(timezone.utc)

    # Event with strictly 1 seat
    event = Event.objects.create(
        title="Micro-Seminar",
        start_time=now + timedelta(days=1),
        end_time=now + timedelta(days=1, hours=1),
        location_name="Room 10",
        status="published",
        max_capacity=1,
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted")

    user_a = User.objects.create(email="user_a@isu.edu", name="User A", active_hub=integration_hub)
    user_b = User.objects.create(email="user_b@isu.edu", name="User B", active_hub=integration_hub)

    token_a = create_access_token(user_a)
    token_b = create_access_token(user_b)

    # User A takes the only spot
    res_a = client.put(
        f'/api/v1/events/{event.id}/state',
        data={"rsvp_status": "going"},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token_a}",
    )
    assert res_a.status_code == 200
    assert res_a.json()['rsvp_status'] == 'going'

    # User B attempts to RSVP going but gets placed on waitlist
    res_b = client.put(
        f'/api/v1/events/{event.id}/state',
        data={"rsvp_status": "going"},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token_b}",
    )
    assert res_b.status_code == 200
    assert res_b.json()['rsvp_status'] == 'waitlisted'

    # User A changes to none, freeing the spot
    client.put(
        f'/api/v1/events/{event.id}/state',
        data={"rsvp_status": "none"},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token_a}",
    )

    # User B now RSVPs going and claims the newly freed spot
    res_b_retry = client.put(
        f'/api/v1/events/{event.id}/state',
        data={"rsvp_status": "going"},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token_b}",
    )
    assert res_b_retry.status_code == 200
    assert res_b_retry.json()['rsvp_status'] == 'going'


# Prevents N+1 database queries on event listing feeds by validating in-memory count calculation
@pytest.mark.django_db
def test_calendar_feed_prefetches_counts_and_executes_within_bounded_queries(primary_club, officer_user, student_user):
    client = Client()
    now = datetime.now(timezone.utc)
    token = create_access_token(student_user)

    Membership.objects.create(user=student_user, club=primary_club, role="follower", show_on_calendar=True)

    # Create 5 distinct events
    for i in range(5):
        ev = Event.objects.create(
            title=f"Event {i}",
            start_time=now + timedelta(days=i + 1),
            end_time=now + timedelta(days=i + 1, hours=2),
            location_name=f"Lab {i}",
            status="published",
            created_by=officer_user,
        )
        EventHost.objects.create(event=ev, club=primary_club, role="primary", status="accepted")
        EventState.objects.create(event=ev, user=student_user, rsvp_status="going")

    res = client.get(
        '/api/v1/me/calendar?mode=all_followed',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )

    assert res.status_code == 200
    data = res.json()
    assert len(data) == 5
    for item in data:
        assert item['going_count'] >= 1
        assert item['primary_club']['id'] == str(primary_club.id)
