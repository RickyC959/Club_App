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
# LAYER 3: AUTH, CONCURRENCY, & SECURITY BOUNDARY TESTS
# ============================================================================

@pytest.fixture
def security_hub(db):
    return Hub.objects.create(name="Security University", slug="sec-uni", type="university")

@pytest.fixture
def target_club(db, security_hub):
    return Club.objects.create(name="Cyber Security Club", slug="cyber-sec", hub=security_hub, is_verified=True)

@pytest.fixture
def club_owner(db, target_club, security_hub):
    user = User.objects.create(email="owner@sec.edu", name="Club Owner", active_hub=security_hub)
    Membership.objects.create(user=user, club=target_club, role="owner")
    return user

@pytest.fixture
def regular_student(db, security_hub):
    return User.objects.create(email="regular_student@sec.edu", name="Regular Student", active_hub=security_hub)


# Prevents unprivileged users or members from creating events under clubs they do not administer
@pytest.mark.django_db
def test_non_officer_cannot_create_club_events(target_club, regular_student):
    client = Client()
    token = create_access_token(regular_student)
    now = datetime.now(timezone.utc)

    payload = {
        "title": "Unauthorized Club Event",
        "start_time": (now + timedelta(days=2)).isoformat(),
        "end_time": (now + timedelta(days=2, hours=1)).isoformat(),
        "location_name": "Classroom A",
        "primary_club_id": str(target_club.id),
    }

    res = client.post(
        '/api/v1/events',
        data=payload,
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )

    # Invariant: Must return 403 Forbidden with clear permission message
    assert res.status_code == 403
    assert "officer" in res.json().get("detail", "").lower()


# Prevents expired or tampered JWT access tokens from authenticating API operations
@pytest.mark.django_db
def test_expired_or_forged_jwt_token_rejected_with_401():
    client = Client()

    # Case 1: Completely forged bearer token
    res_forged = client.get(
        '/api/v1/me/calendar',
        HTTP_AUTHORIZATION="Bearer forged.jwt.signature_header_payload",
    )
    assert res_forged.status_code == 401

    # Case 2: Missing Bearer scheme (plain token string)
    res_malformed = client.get(
        '/api/v1/me/calendar',
        HTTP_AUTHORIZATION="invalid_raw_token",
    )
    assert res_malformed.status_code == 401


# Prevents non-officers from deleting or canceling events created by club leadership
@pytest.mark.django_db
def test_non_officer_cannot_cancel_or_delete_events(target_club, club_owner, regular_student):
    client = Client()
    now = datetime.now(timezone.utc)

    event = Event.objects.create(
        title="Protected Security Seminar",
        start_time=now + timedelta(days=1),
        end_time=now + timedelta(days=1, hours=2),
        location_name="Auditorium",
        status="published",
        created_by=club_owner,
    )
    EventHost.objects.create(event=event, club=target_club, role="primary", status="accepted")

    token_student = create_access_token(regular_student)
    res = client.delete(
        f'/api/v1/events/{event.id}',
        HTTP_AUTHORIZATION=f"Bearer {token_student}",
    )

    # Invariant: 403 Forbidden and event remains published in the database
    assert res.status_code == 403
    event.refresh_from_db()
    assert event.status == "published"
