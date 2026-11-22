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
# LAYER 3: CROSS-PLATFORM & RESILIENCE TESTS (MULTI-CLIENT SPECIFIC)
# ============================================================================

@pytest.fixture
def resilience_hub(db):
    return Hub.objects.create(name="Resilience University", slug="ru", type="university")

@pytest.fixture
def club(db, resilience_hub):
    return Club.objects.create(name="Coding Society", slug="coding-soc", hub=resilience_hub, is_verified=True)

@pytest.fixture
def officer(db, club, resilience_hub):
    user = User.objects.create(email="officer_resilience@ru.edu", name="Officer Resilience", active_hub=resilience_hub)
    Membership.objects.create(user=user, club=club, role="officer")
    return user

@pytest.fixture
def student(db, resilience_hub):
    return User.objects.create(email="student_resilience@ru.edu", name="Student Resilience", active_hub=resilience_hub)


# Prevents older mobile app builds from crashing with 422 errors when omitting newer optional fields
@pytest.mark.django_db
def test_legacy_mobile_client_minimal_payload_backward_compatibility(club, officer):
    client = Client()
    token = create_access_token(officer)
    now = datetime.now(timezone.utc)

    # Legacy v1.0 payload: strictly required fields only, missing description, perks, co_hosts, visibility
    legacy_payload = {
        "title": "Legacy App Workshop",
        "start_time": (now + timedelta(days=3)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "end_time": (now + timedelta(days=3, hours=2)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "location_name": "Auditorium C",
        "primary_club_id": str(club.id),
    }

    res = client.post(
        '/api/v1/events',
        data=legacy_payload,
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )

    # Invariant: Must succeed with 201 Created and assign valid server defaults
    assert res.status_code == 201
    data = res.json()
    assert data['title'] == "Legacy App Workshop"
    assert data['description'] == ""
    assert data['perks'] == []
    assert data['visibility'] == "hub_only"
    assert data['status'] == "draft"


# Prevents mobile network retry storms from duplicating EventState rows or throwing 500 UniqueConstraint violations
@pytest.mark.django_db
def test_idempotent_rsvp_retries_do_not_duplicate_records(club, officer, student):
    client = Client()
    token = create_access_token(student)
    now = datetime.now(timezone.utc)

    event = Event.objects.create(
        title="Idempotency Test Event",
        start_time=now + timedelta(days=1),
        end_time=now + timedelta(days=1, hours=1),
        location_name="Room 10",
        status="published",
        created_by=officer,
    )
    EventHost.objects.create(event=event, club=club, role="primary", status="accepted")

    # Client simulates 3 rapid retries due to packet drops or aggressive retry interceptors
    for _ in range(3):
        res = client.put(
            f'/api/v1/events/{event.id}/state',
            data={"rsvp_status": "going"},
            content_type='application/json',
            HTTP_AUTHORIZATION=f"Bearer {token}",
        )
        assert res.status_code == 200

    # Invariant: Exactly ONE EventState record exists for this user and event
    assert EventState.objects.filter(user=student, event=event).count() == 1
    assert EventState.objects.get(user=student, event=event).rsvp_status == "going"


# Prevents Insecure Direct Object References (IDOR) where User A modifies or accesses User B's private calendar/RSVP state
@pytest.mark.django_db
def test_cross_user_authorization_boundary_enforces_user_isolation(club, officer, student, resilience_hub):
    client = Client()
    user_victim = User.objects.create(email="victim@ru.edu", name="Victim User", active_hub=resilience_hub)

    token_attacker = create_access_token(student)
    now = datetime.now(timezone.utc)

    event = Event.objects.create(
        title="Private Schedule Event",
        start_time=now + timedelta(days=2),
        end_time=now + timedelta(days=2, hours=1),
        location_name="Confidential Room",
        status="published",
        created_by=officer,
    )
    EventHost.objects.create(event=event, club=club, role="primary", status="accepted")
    victim_state = EventState.objects.create(user=user_victim, event=event, rsvp_status="going", is_hidden=False)

    # Attacker calls PUT /events/{id}/state with their own token -> must NEVER mutate victim's state
    res = client.put(
        f'/api/v1/events/{event.id}/state',
        data={"rsvp_status": "interested"},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token_attacker}",
    )
    assert res.status_code == 200

    victim_state.refresh_from_db()
    # Victim's state remains intact
    assert victim_state.rsvp_status == "going"
    # Attacker's separate state was created
    attacker_state = EventState.objects.get(user=student, event=event)
    assert attacker_state.rsvp_status == "interested"
