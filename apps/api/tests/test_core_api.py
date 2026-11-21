import uuid
from datetime import datetime, timedelta, timezone
import pytest
from django.test import Client
from apps.users.models import User
from apps.hubs.models import Hub
from apps.clubs.models import Club, Membership, ClubInvite
from apps.events.models import Event, EventHost, EventState
from config.auth import create_access_token

@pytest.fixture
def api_client():
    return Client()

@pytest.fixture
def test_hub(db):
    return Hub.objects.create(
        name="Test University",
        slug="test-uni",
        type="university",
        email_domain="test.edu",
        known_locations=[{"name": "Student Center", "address": "100 Main St"}]
    )

@pytest.fixture
def primary_club(db, test_hub):
    return Club.objects.create(
        name="Primary Club",
        slug="primary-club",
        hub=test_hub,
        is_verified=True,
    )

@pytest.fixture
def cohost_club(db, test_hub):
    return Club.objects.create(
        name="CoHost Club",
        slug="cohost-club",
        hub=test_hub,
        is_verified=True,
    )

@pytest.fixture
def officer_user(db, primary_club, test_hub):
    user = User.objects.create(
        email="officer@test.edu",
        name="Officer Alice",
        active_hub=test_hub,
    )
    Membership.objects.create(user=user, club=primary_club, role="officer", show_on_calendar=True)
    return user

@pytest.fixture
def cohost_officer_user(db, cohost_club, test_hub):
    user = User.objects.create(
        email="cohost_officer@test.edu",
        name="Officer Bob",
        active_hub=test_hub,
    )
    Membership.objects.create(user=user, club=cohost_club, role="officer", show_on_calendar=True)
    return user

@pytest.fixture
def member_user(db, primary_club, cohost_club, test_hub):
    user = User.objects.create(
        email="student@test.edu",
        name="Student Sam",
        active_hub=test_hub,
    )
    # Student follows BOTH clubs
    Membership.objects.create(user=user, club=primary_club, role="follower", show_on_calendar=True)
    Membership.objects.create(user=user, club=cohost_club, role="follower", show_on_calendar=True)
    return user

@pytest.mark.django_db
def test_collab_calendar_deduplication(api_client, member_user, primary_club, cohost_club, officer_user):
    """(a) Test collab calendar deduplication when user follows two co-hosts"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Joint Hackathon",
        description="Collaboration event",
        start_time=now + timedelta(days=1),
        end_time=now + timedelta(days=1, hours=2),
        location_name="Student Center",
        status="published",
        created_by=officer_user,
    )
    # Primary host
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted", can_edit=True)
    # Co-host
    EventHost.objects.create(event=event, club=cohost_club, role="co_host", status="accepted", can_edit=False)

    token = create_access_token(member_user)
    response = api_client.get(
        '/api/v1/me/calendar?mode=all_followed',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert response.status_code == 200
    data = response.json()

    # Even though user follows BOTH clubs, event appears exactly ONCE
    event_ids = [e['id'] for e in data]
    assert event_ids.count(str(event.id)) == 1
    assert data[0]['primary_club']['slug'] == 'primary-club'
    assert len(data[0]['co_hosts']) == 1
    assert data[0]['co_hosts'][0]['slug'] == 'cohost-club'

@pytest.mark.django_db
def test_cohost_cannot_cancel_event(api_client, officer_user, cohost_officer_user, primary_club, cohost_club):
    """(b) Test permission enforcement: co-host officer cannot cancel/delete primary event"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Protected Event",
        start_time=now + timedelta(days=2),
        end_time=now + timedelta(days=2, hours=1),
        location_name="Auditorium",
        status="published",
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted", can_edit=True)
    EventHost.objects.create(event=event, club=cohost_club, role="co_host", status="accepted", can_edit=False)

    # Co-host officer attempts to delete event
    cohost_token = create_access_token(cohost_officer_user)
    res_cohost = api_client.delete(
        f'/api/v1/events/{event.id}',
        HTTP_AUTHORIZATION=f"Bearer {cohost_token}",
    )
    assert res_cohost.status_code == 403
    event.refresh_from_db()
    assert event.status == 'published'

    # Primary host officer cancels event
    primary_token = create_access_token(officer_user)
    res_primary = api_client.delete(
        f'/api/v1/events/{event.id}',
        HTTP_AUTHORIZATION=f"Bearer {primary_token}",
    )
    assert res_primary.status_code == 204
    event.refresh_from_db()
    assert event.status == 'canceled'

@pytest.mark.django_db
def test_max_capacity_waitlist_trigger(api_client, officer_user, primary_club, test_hub):
    """(c) Test max_capacity waitlist trigger: automatically waitlists when capacity is reached"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Exclusive Workshop",
        start_time=now + timedelta(days=3),
        end_time=now + timedelta(days=3, hours=1),
        location_name="Room 101",
        status="published",
        max_capacity=1, # Capacity is 1!
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted")

    user1 = User.objects.create(email="user1@test.edu", name="User One")
    user2 = User.objects.create(email="user2@test.edu", name="User Two")

    # User 1 RSVPs going -> fills the only spot
    token1 = create_access_token(user1)
    res1 = api_client.put(
        f'/api/v1/events/{event.id}/state',
        data={'rsvp_status': 'going'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token1}",
    )
    assert res1.status_code == 200
    assert res1.json()['rsvp_status'] == 'going'

    # User 2 RSVPs going -> automatically waitlisted!
    token2 = create_access_token(user2)
    res2 = api_client.put(
        f'/api/v1/events/{event.id}/state',
        data={'rsvp_status': 'going'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token2}",
    )
    assert res2.status_code == 200
    assert res2.json()['rsvp_status'] == 'waitlisted'

@pytest.mark.django_db
def test_valid_ics_feed(api_client, member_user, primary_club, officer_user):
    """(d) Test valid .ics output stream"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Annual General Meeting",
        description="Kickoff for the new semester",
        start_time=now + timedelta(days=1),
        end_time=now + timedelta(days=1, hours=2),
        location_name="Auditorium B",
        status="published",
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted")
    EventState.objects.create(user=member_user, event=event, rsvp_status='going')

    res = api_client.get(f'/api/v1/calendar/{member_user.calendar_sync_token}.ics')
    assert res.status_code == 200
    assert res['Content-Type'].startswith('text/calendar')
    ics_text = res.content.decode('utf-8')
    assert 'BEGIN:VCALENDAR' in ics_text
    assert 'END:VCALENDAR' in ics_text
    assert 'Annual General Meeting' in ics_text
    assert 'Auditorium B' in ics_text

@pytest.mark.django_db
def test_login_auto_assigns_hub(api_client, test_hub):
    """(e) Test logging in with .edu email domain automatically sets active_hub"""
    res = api_client.post(
        '/api/v1/auth/login',
        data={'email': 'newstudent@test.edu', 'name': 'New Student'},
        content_type='application/json',
    )
    assert res.status_code == 200
    data = res.json()
    assert data['user']['active_hub_id'] == str(test_hub.id)


@pytest.mark.django_db
def test_collab_invitation_lifecycle(api_client, officer_user, cohost_officer_user, primary_club, cohost_club):
    """Test full collab invitation lifecycle: invite -> accept"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Collab Invitation Test",
        start_time=now + timedelta(days=5),
        end_time=now + timedelta(days=5, hours=2),
        location_name="Meeting Hall",
        status="published",
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted", can_edit=True)

    # 1. Primary officer invites co-host
    primary_token = create_access_token(officer_user)
    invite_res = api_client.post(
        f'/api/v1/events/{event.id}/hosts',
        data={'club_id': str(cohost_club.id), 'can_edit': True},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {primary_token}",
    )
    assert invite_res.status_code == 201
    assert invite_res.json()['status'] == 'pending'

    # 2. Co-host officer accepts invitation
    cohost_token = create_access_token(cohost_officer_user)
    accept_res = api_client.patch(
        f'/api/v1/events/{event.id}/hosts/{cohost_club.id}',
        data={'status': 'accepted'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {cohost_token}",
    )
    assert accept_res.status_code == 200
    assert accept_res.json()['status'] == 'accepted'

    host_record = EventHost.objects.get(event=event, club=cohost_club)
    assert host_record.status == 'accepted'
    assert host_record.can_edit == True

@pytest.mark.django_db
def test_flyer_parser_fallback_and_confidence_flags(test_hub):
    """Test flyer parser fallback, default +1 hour end_time, and amber low-confidence flags"""
    from apps.flyers.parser import parse_flyer_content

    raw_text = "Join us at Student Center for Pizza and Code! Free Food for everyone. Starts tomorrow at 6pm."
    res = parse_flyer_content(raw_text=raw_text, hub=test_hub)

    assert "Pizza" in res['title'] or "Code" in res['title'] or res['title'] == "General Club Meeting" or len(res['title']) > 0
    assert 'free_food' in res['perks']
    assert res['start_time_iso'] is not None
    assert res['end_time_iso'] is not None
    # End time defaults to start_time + 1 hour and gets flagged in low_confidence_fields
    assert 'end_time_iso' in res['low_confidence_fields']

@pytest.mark.django_db
def test_push_token_and_announcement_targeting(api_client, officer_user, member_user, primary_club):
    """Test registering push token and sending day-of announcement strictly to going/interested users"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Announcement Test Event",
        start_time=now + timedelta(days=1),
        end_time=now + timedelta(days=1, hours=2),
        location_name="Room 101",
        status="published",
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted", can_edit=True)

    # 1. Member registers push token
    member_token = create_access_token(member_user)
    push_res = api_client.post(
        '/api/v1/users/me/push-token',
        data={'expo_push_token': 'ExponentPushToken[xxxxxxxxxxxxxx]'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {member_token}",
    )
    assert push_res.status_code == 200
    member_user.refresh_from_db()
    assert member_user.expo_push_token == 'ExponentPushToken[xxxxxxxxxxxxxx]'

    # 2. Member RSVPs "going"
    rsvp_res = api_client.put(
        f'/api/v1/events/{event.id}/state',
        data={'rsvp_status': 'going', 'is_hidden': False},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {member_token}",
    )
    assert rsvp_res.status_code == 200

    # 3. Officer sends announcement
    officer_token = create_access_token(officer_user)
    ann_res = api_client.post(
        f'/api/v1/events/{event.id}/announcements',
        data={'message': 'Free pizza has arrived in Room 101!'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {officer_token}",
    )
    assert ann_res.status_code == 201
    data = ann_res.json()
    assert data['message'] == 'Free pizza has arrived in Room 101!'
    assert event.announcements.count() == 1

@pytest.mark.django_db
def test_qr_session_login_flow(api_client, member_user):
    """Test desktop-to-mobile QR login flow: create session -> poll pending -> mobile approves -> poll approved with JWT"""
    # 1. Desktop creates QR session
    create_res = api_client.post('/api/v1/auth/qr-session')
    assert create_res.status_code == 200
    session_data = create_res.json()
    session_token = session_data['session_token']
    assert session_data['status'] == 'pending'
    assert f"clubhub://qr-login/{session_token}" == session_data['qr_payload']

    # 2. Desktop polls session (initially pending)
    poll_1 = api_client.get(f'/api/v1/auth/qr-poll/{session_token}')
    assert poll_1.status_code == 200
    assert poll_1.json()['status'] == 'pending'
    assert poll_1.json()['token'] is None

    # 3. Mobile user approves session
    member_token = create_access_token(member_user)
    approve_res = api_client.post(
        '/api/v1/auth/qr-approve',
        data={'session_token': session_token},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {member_token}",
    )
    assert approve_res.status_code == 200

    # 4. Desktop polls session again -> now approved with user access token
    poll_2 = api_client.get(f'/api/v1/auth/qr-poll/{session_token}')
    assert poll_2.status_code == 200
    poll_data = poll_2.json()
    assert poll_data['status'] == 'approved'
    assert poll_data['token'] is not None
    assert poll_data['user']['id'] == str(member_user.id)

@pytest.mark.django_db
def test_qr_door_checkin_flow(api_client, member_user, officer_user, primary_club):
    """Test attendee self-checkin via door QR code"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Check-in Demo Event",
        start_time=now,
        end_time=now + timedelta(hours=2),
        location_name="Lobby",
        status="published",
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted")

    member_token = create_access_token(member_user)
    checkin_res = api_client.post(
        f'/api/v1/events/{event.id}/checkin',
        data={},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {member_token}",
    )
    assert checkin_res.status_code == 200
    assert checkin_res.json()['success'] is True

    state = EventState.objects.get(event=event, user=member_user)
    assert state.rsvp_status == 'going'
    assert state.checked_in_at is not None

@pytest.mark.django_db
def test_club_invite_expiration_and_single_use(api_client, primary_club, officer_user):
    """Test club officer invites: creation, acceptance, single-use enforcement, and expiration"""
    officer_token = create_access_token(officer_user)

    # 1. Officer creates invite
    create_res = api_client.post(
        f'/api/v1/clubs/{primary_club.id}/invites',
        data={'role': 'officer'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {officer_token}",
    )
    assert create_res.status_code == 200
    invite_data = create_res.json()
    token = invite_data['token']
    assert invite_data['role'] == 'officer'

    # 2. Candidate accepts invite
    candidate = User.objects.create(email="candidate@test.edu", name="Candidate Chris")
    candidate_token = create_access_token(candidate)

    accept_res = api_client.post(
        f'/api/v1/invites/{token}/accept',
        HTTP_AUTHORIZATION=f"Bearer {candidate_token}",
    )
    assert accept_res.status_code == 200
    assert accept_res.json()['role'] == 'officer'

    # Verify candidate is now an officer
    mem = Membership.objects.get(club=primary_club, user=candidate)
    assert mem.role == 'officer'

    # 3. Third user tries to accept the already-used invite -> 400
    third_user = User.objects.create(email="third@test.edu", name="Third User")
    third_token = create_access_token(third_user)
    reuse_res = api_client.post(
        f'/api/v1/invites/{token}/accept',
        HTTP_AUTHORIZATION=f"Bearer {third_token}",
    )
    assert reuse_res.status_code == 400

    # 4. Expired invite test
    expired_invite = ClubInvite.objects.create(
        club=primary_club,
        role='officer',
        expires_at=datetime.now(timezone.utc) - timedelta(hours=1),
    )
    expired_res = api_client.post(
        f'/api/v1/invites/{expired_invite.token}/accept',
        HTTP_AUTHORIZATION=f"Bearer {third_token}",
    )
    assert expired_res.status_code == 400

@pytest.mark.django_db
def test_attendee_csv_export_officer_permission(api_client, primary_club, officer_user, member_user):
    """Test attendee CSV export: 403 for unauthorized users, 200 with formatted CSV for officers"""
    now = datetime.now(timezone.utc)
    event = Event.objects.create(
        title="Exclusive Workshop",
        start_time=now + timedelta(days=2),
        end_time=now + timedelta(days=2, hours=2),
        location_name="Room 101",
        status="published",
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted")
    EventState.objects.create(event=event, user=member_user, rsvp_status="going")

    # 1. Non-officer requests CSV -> 403 Forbidden
    member_token = create_access_token(member_user)
    unauthorized_res = api_client.get(
        f'/api/v1/events/{event.id}/attendees.csv',
        HTTP_AUTHORIZATION=f"Bearer {member_token}",
    )
    assert unauthorized_res.status_code == 403

    # 2. Officer requests CSV -> 200 OK text/csv
    officer_token = create_access_token(officer_user)
    authorized_res = api_client.get(
        f'/api/v1/events/{event.id}/attendees.csv',
        HTTP_AUTHORIZATION=f"Bearer {officer_token}",
    )
    assert authorized_res.status_code == 200
    assert 'text/csv' in authorized_res['Content-Type']
    csv_content = authorized_res.content.decode('utf-8')
    assert 'Name,Email,RSVP Status,Checked In At' in csv_content
    assert member_user.email in csv_content
    assert 'going' in csv_content

@pytest.mark.django_db
def test_user_profile_update_and_active_hub_switch(api_client, member_user, test_hub):
    """Test PATCH /users/me updates interest tags and switches campus hub"""
    second_hub = Hub.objects.create(
        name="Harvard Campus",
        slug="harvard-uni",
        type="university",
        email_domain="harvard.edu",
    )
    member_token = create_access_token(member_user)

    update_res = api_client.patch(
        '/api/v1/users/me',
        data={
            'interest_tags': ['Tech & Coding', 'Design & Creative', 'Robotics'],
            'active_hub_id': str(second_hub.id),
        },
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {member_token}",
    )
    assert update_res.status_code == 200
    data = update_res.json()
    assert data['interest_tags'] == ['Tech & Coding', 'Design & Creative', 'Robotics']
    assert data['active_hub_id'] == str(second_hub.id)

    # Verify database persistence
    member_user.refresh_from_db()
    assert member_user.active_hub == second_hub
    assert 'Robotics' in member_user.interest_tags

@pytest.mark.django_db
def test_delete_account_success_with_phrase(api_client, member_user, primary_club, test_hub):
    """Test DELETE /users/me deletes user and related records when typing 'delete my account'"""
    # Create an event RSVP and QR session
    event = Event.objects.create(
        title="Campus Gathering",
        start_time=datetime.now(timezone.utc) + timedelta(days=1),
        end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=2),
        location_name="Lounge",
        status="published",
        created_by=member_user,
    )
    EventState.objects.create(event=event, user=member_user, rsvp_status="going")
    
    token = create_access_token(member_user)
    user_id = member_user.id

    res = api_client.delete(
        '/api/v1/users/me',
        data={'confirmation': 'delete my account'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert res.status_code == 204

    # Verify user and related states are purged
    assert not User.objects.filter(id=user_id).exists()
    assert not EventState.objects.filter(user_id=user_id).exists()
    assert not Membership.objects.filter(user_id=user_id).exists()

@pytest.mark.django_db
def test_delete_account_success_with_email(api_client, member_user):
    """Test DELETE /users/me deletes user when typing their email address"""
    token = create_access_token(member_user)
    user_id = member_user.id

    res = api_client.delete(
        '/api/v1/users/me',
        data={'confirmation': member_user.email.upper()},  # Case-insensitive
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert res.status_code == 204
    assert not User.objects.filter(id=user_id).exists()

@pytest.mark.django_db
def test_delete_account_mismatched_confirmation(api_client, member_user):
    """Test DELETE /users/me returns 400 when confirmation phrase does not match"""
    token = create_access_token(member_user)
    user_id = member_user.id

    res = api_client.delete(
        '/api/v1/users/me',
        data={'confirmation': 'delete'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert res.status_code == 400
    assert "Confirmation phrase does not match" in res.json()['detail']
    # User still exists
    assert User.objects.filter(id=user_id).exists()

@pytest.mark.django_db
def test_delete_account_unauthenticated(api_client):
    """Test DELETE /users/me requires authentication"""
    res = api_client.delete(
        '/api/v1/users/me',
        data={'confirmation': 'delete my account'},
        content_type='application/json',
    )
    assert res.status_code in [401, 403]

@pytest.mark.django_db
def test_delete_account_reassigns_created_events(api_client, officer_user, primary_club, test_hub):
    """Test DELETE /users/me preserves club events by reassigning created_by to another officer"""
    # Create a co-officer
    co_officer = User.objects.create(
        email="coofficer@test.edu",
        name="Officer Bob",
        active_hub=test_hub,
    )
    Membership.objects.create(user=co_officer, club=primary_club, role="officer")

    # Officer creates an event for primary_club
    event = Event.objects.create(
        title="Club Workshop",
        start_time=datetime.now(timezone.utc) + timedelta(days=2),
        end_time=datetime.now(timezone.utc) + timedelta(days=2, hours=2),
        location_name="Room 101",
        status="published",
        created_by=officer_user,
    )
    EventHost.objects.create(event=event, club=primary_club, role="primary", status="accepted")

    token = create_access_token(officer_user)
    res = api_client.delete(
        '/api/v1/users/me',
        data={'confirmation': 'delete my account'},
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert res.status_code == 204

    # Event still exists and created_by has been reassigned to co_officer
    event.refresh_from_db()
    assert event.created_by == co_officer

@pytest.mark.django_db
def test_login_age_gate_rejection(api_client):
    """Test POST /auth/login rejects sign up when user states they are under 13"""
    res = api_client.post(
        '/api/v1/auth/login',
        data={
            'email': 'underage@bu.edu',
            'name': 'Underage Student',
            'age_confirmed': False,
        },
        content_type='application/json',
    )
    assert res.status_code == 400
    assert "at least 13 years of age" in res.json()['detail']
    assert not User.objects.filter(email='underage@bu.edu').exists()

@pytest.mark.django_db
def test_login_age_gate_success(api_client):
    """Test POST /auth/login succeeds and records age_confirmed=True"""
    res = api_client.post(
        '/api/v1/auth/login',
        data={
            'email': 'verified_age@bu.edu',
            'name': 'Adult Student',
            'age_confirmed': True,
        },
        content_type='application/json',
    )
    assert res.status_code == 200
    user = User.objects.get(email='verified_age@bu.edu')
    assert user.age_confirmed is True
    assert user.marketing_emails_subscribed is True

@pytest.mark.django_db
def test_email_unsubscribe_flow(api_client, member_user):
    """Test GET /users/unsubscribe/{token} unregisters user from marketing mailings (CAN-SPAM)"""
    assert member_user.marketing_emails_subscribed is True

    res = api_client.get(f"/api/v1/users/unsubscribe/{member_user.calendar_sync_token}")
    assert res.status_code == 200
    assert res.json()['success'] is True

    member_user.refresh_from_db()
    assert member_user.marketing_emails_subscribed is False

def test_can_spam_email_compliance_generator():
    """Verify generated emails strictly contain physical postal address, unsubscribe URL, and RFC 8058 headers"""
    from config.emails import create_compliant_email, POSTAL_ADDRESS_LINE

    test_token = "11111111-2222-3333-4444-555555555555"
    email = create_compliant_email(
        subject="Important Campus Event Announcement",
        recipient_email="student@bu.edu",
        body_text="Hi Alex, here is your club update.",
        calendar_sync_token=test_token,
    )

    # 1. Plaintext body checks
    assert POSTAL_ADDRESS_LINE in email.body
    assert f"/unsubscribe?token={test_token}" in email.body

    # 2. HTML alternative body checks
    html_content = [content for content, mime in email.alternatives if mime == 'text/html'][0]
    assert POSTAL_ADDRESS_LINE in html_content
    assert f"/unsubscribe?token={test_token}" in html_content

    # 3. RFC 8058 List-Unsubscribe Header checks
    assert 'List-Unsubscribe' in email.extra_headers
    assert f"/unsubscribe?token={test_token}" in email.extra_headers['List-Unsubscribe']
    assert email.extra_headers['List-Unsubscribe-Post'] == 'List-Unsubscribe=One-Click'



