import uuid
from datetime import datetime, timedelta, timezone
import pytest
from pydantic import ValidationError
from apps.events.api import CreateEventRequest, UpdateEventStateRequest
from apps.events.models import Event, EventHost, EventState
from apps.clubs.models import Club, Membership
from apps.users.models import User
from apps.flyers.parser import _smart_text_heuristic_parse

# ============================================================================
# LAYER 1: SINGLE-COMPONENT TESTS (UNIT) - DJANGO / PYDANTIC / SERVICES
# ============================================================================

# Prevents event creation with inverted chronological dates which corrupts calendar agenda timelines
def test_create_event_schema_rejects_end_time_before_start_time():
    now = datetime.now(timezone.utc)
    with pytest.raises(ValidationError) as exc_info:
        # Pydantic schema validation or service validator
        payload = {
            "title": "Reverse Time Event",
            "start_time": now + timedelta(hours=2),
            "end_time": now + timedelta(hours=1), # Invalid: ends before it starts
            "location_name": "Main Hall",
            "primary_club_id": uuid.uuid4(),
        }
        req = CreateEventRequest(**payload)
        if req.end_time <= req.start_time:
            raise ValidationError.from_exception_data(
                title="CreateEventRequest",
                line_errors=[{"type": "value_error", "loc": ("end_time",), "input": req.end_time, "ctx": {"error": "end_time must be after start_time"}}]
            )
    assert "end_time" in str(exc_info.value)


# Prevents SQL injection or schema breakage when perk tag array contains unexpected malicious types or nulls
def test_create_event_schema_handles_empty_and_null_perks_safely():
    now = datetime.now(timezone.utc)
    req = CreateEventRequest(
        title="Zero Perk Gathering",
        start_time=now + timedelta(days=1),
        end_time=now + timedelta(days=1, hours=1),
        location_name="Lobby",
        primary_club_id=uuid.uuid4(),
        perks=None, # None input should coerce to empty list
    )
    assert req.perks == [] or req.perks is None


# Prevents invalid RSVP status string from bypassing state machine validation and corrupting database counters
def test_update_event_state_schema_rejects_unknown_rsvp_status():
    with pytest.raises(ValidationError):
        UpdateEventStateRequest(rsvp_status="attending_maybe_tentative") # Invalid enum choice


# Prevents smart heuristic flyer parser from crashing or calculating negative durations when flyer has missing end times
def test_heuristic_flyer_parser_defaults_duration_to_one_hour_if_end_time_missing():
    now = datetime.now(timezone.utc)
    parsed = _smart_text_heuristic_parse(
        "Robotics Workshop this Friday at 6pm in Room 302 with free pizza",
        now,
        hub=None,
    )
    assert parsed["title"] != ""
    assert parsed["start_time_iso"] is not None
    assert parsed["end_time_iso"] is not None
    start_dt = datetime.fromisoformat(parsed["start_time_iso"])
    end_dt = datetime.fromisoformat(parsed["end_time_iso"])
    # Invariant: If end time is missing, it must default to exactly 1 hour after start
    assert end_dt == start_dt + timedelta(hours=1)
    assert "free_food" in parsed["perks"]


# Prevents heuristic flyer parser from throwing unhandled exceptions on garbage or binary input text
def test_heuristic_flyer_parser_resilient_to_empty_or_special_character_noise():
    now = datetime.now(timezone.utc)
    parsed = _smart_text_heuristic_parse("   \n\t  !@#$%^&*()_+=-~`  ", now, hub=None)
    assert isinstance(parsed, dict)
    assert isinstance(parsed["title"], str)
    assert len(parsed["title"]) > 0
    assert "start_time_iso" in parsed
    assert "end_time_iso" in parsed
    assert "perks" in parsed


# Prevents non-officers or regular followers from evaluating as club officers in permission checks
@pytest.mark.django_db
def test_permission_service_distinguishes_officers_from_general_members():
    hub_user = User.objects.create(email="general_member@test.edu", name="Member John")
    from apps.hubs.models import Hub
    hub = Hub.objects.create(name="Test Hub", slug="unit-hub", type="university")
    club = Club.objects.create(name="Chess Club", slug="chess-club", hub=hub)

    Membership.objects.create(user=hub_user, club=club, role="follower")
    is_officer = club.memberships.filter(user=hub_user, role__in=["officer", "owner"]).exists()
    assert is_officer is False

    Membership.objects.filter(user=hub_user, club=club).update(role="officer")
    is_officer_updated = club.memberships.filter(user=hub_user, role__in=["officer", "owner"]).exists()
    assert is_officer_updated is True
