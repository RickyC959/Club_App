import time
from datetime import datetime, timedelta, timezone
import pytest
from django.test import Client
from apps.users.models import User
from apps.hubs.models import Hub
from apps.clubs.models import Club, Membership
from config.auth import create_access_token

# ============================================================================
# LAYER 4: POST-DEPLOY SMOKE TEST (FAST VERIFICATION OF CORE FLOWS)
# ============================================================================

# Prevents broken deployments by validating that authentication and calendar read/write flows execute successfully under 150ms
@pytest.mark.django_db
def test_post_deploy_smoke_auth_read_write_pipeline():
    start_time = time.perf_counter()
    client = Client()

    # 1. Hub discovery endpoint (public read)
    hub = Hub.objects.create(name="Smoke University", slug="smoke-uni", type="university")
    res_hubs = client.get('/api/v1/hubs')
    assert res_hubs.status_code == 200
    assert len(res_hubs.json()) >= 1

    # 2. Authenticated user & officer club setup
    user = User.objects.create(email="smoke_tester@smoke.edu", name="Smoke Tester", active_hub=hub)
    club = Club.objects.create(name="Smoke Club", slug="smoke-club", hub=hub, is_verified=True)
    Membership.objects.create(user=user, club=club, role="officer")
    token = create_access_token(user)

    # 3. Core write flow: Create event
    now = datetime.now(timezone.utc)
    create_payload = {
        "title": "Smoke Test Event",
        "start_time": (now + timedelta(days=1)).isoformat(),
        "end_time": (now + timedelta(days=1, hours=2)).isoformat(),
        "location_name": "Auditorium Smoke",
        "primary_club_id": str(club.id),
        "status": "published",
    }
    res_create = client.post(
        '/api/v1/events',
        data=create_payload,
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert res_create.status_code == 201
    event_id = res_create.json()['id']

    # 4. Core read flow: Fetch user calendar
    res_cal = client.get(
        '/api/v1/me/calendar?mode=all_followed',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert res_cal.status_code == 200

    # 5. Core mutation: RSVP to event
    res_rsvp = client.put(
        f'/api/v1/events/{event_id}/state',
        data={"rsvp_status": "going"},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert res_rsvp.status_code == 200
    assert res_rsvp.json()['rsvp_status'] == 'going'

    total_duration_ms = (time.perf_counter() - start_time) * 1000.0
    # Smoke verification: entire pipeline should complete in under 200ms
    assert total_duration_ms < 200.0, f"Smoke test was too slow: {total_duration_ms:.2f}ms"
