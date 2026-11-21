import uuid
from typing import List, Optional
from datetime import datetime, timedelta, timezone
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone as dj_timezone
from ninja import Router, Schema
from ninja.errors import HttpError
from config.auth import AuthBearer, create_access_token
from .models import User, QRSession
from apps.hubs.models import Hub

router = Router(tags=['Auth & Users'])

class LoginRequest(Schema):
    email: str
    edu_email: Optional[str] = None
    name: Optional[str] = None
    age_confirmed: Optional[bool] = None

class SSORequest(Schema):
    provider: str
    id_token: str
    name: Optional[str] = None
    email: Optional[str] = None

class UserSchema(Schema):
    id: uuid.UUID
    email: str
    edu_email: Optional[str] = None
    name: str
    avatar_url: Optional[str] = None
    interest_tags: List[str]
    active_hub_id: Optional[uuid.UUID] = None
    calendar_sync_token: uuid.UUID
    age_confirmed: bool = False
    marketing_emails_subscribed: bool = True

    @staticmethod
    def resolve_active_hub_id(obj):
        return obj.active_hub_id

class AuthResponse(Schema):
    token: str
    user: UserSchema

class UpdateUserRequest(Schema):
    name: Optional[str] = None
    avatar_url: Optional[str] = None
    interest_tags: Optional[List[str]] = None
    active_hub_id: Optional[uuid.UUID] = None
    marketing_emails_subscribed: Optional[bool] = None

class PushTokenRequest(Schema):
    expo_push_token: str

class DeleteAccountRequest(Schema):
    confirmation: str

class UnsubscribeResponse(Schema):
    success: bool
    message: str

class QRSessionResponse(Schema):
    session_token: uuid.UUID
    qr_payload: str
    status: str
    token: Optional[str] = None
    user: Optional[UserSchema] = None

class QRApproveRequest(Schema):
    session_token: uuid.UUID

def _match_and_assign_hub(user: User, email: str, edu_email: Optional[str] = None):
    """Auto-assigns active_hub if email domain matches a Hub.email_domain"""
    check_emails = [e for e in [edu_email, email] if e]
    for e in check_emails:
        if '@' in e:
            domain = e.split('@')[-1].lower()
            matching_hub = Hub.objects.filter(email_domain__iexact=domain).first()
            if matching_hub:
                user.active_hub = matching_hub
                return

@router.post('/auth/login', response=AuthResponse, auth=None)
def login(request, data: LoginRequest):
    email = data.email.strip().lower()

    if data.age_confirmed is False:
        raise HttpError(400, "You must certify that you are at least 13 years of age to sign up.")

    user, created = User.objects.get_or_create(
        email=email,
        defaults={
            'name': data.name or email.split('@')[0].capitalize(),
            'edu_email': data.edu_email.strip().lower() if data.edu_email else None,
            'age_confirmed': bool(data.age_confirmed),
        }
    )
    if data.name and not user.name:
        user.name = data.name
    if data.edu_email and not user.edu_email:
        user.edu_email = data.edu_email.strip().lower()
    if data.age_confirmed is not None:
        user.age_confirmed = data.age_confirmed

    if not user.active_hub:
        _match_and_assign_hub(user, user.email, user.edu_email)
    user.save()

    token = create_access_token(user)
    return {'token': token, 'user': user}

@router.post('/auth/sso', response=AuthResponse, auth=None)
def sso_login(request, data: SSORequest):
    email = (data.email or f"{data.id_token[:12]}@sso.user").strip().lower()
    user, created = User.objects.get_or_create(
        email=email,
        defaults={
            'name': data.name or 'SSO User',
        }
    )
    if not user.active_hub:
        _match_and_assign_hub(user, user.email)
        user.save()

    token = create_access_token(user)
    return {'token': token, 'user': user}

@router.post('/auth/qr-session', response=QRSessionResponse, auth=None)
def create_qr_session(request):
    expires = dj_timezone.now() + timedelta(minutes=5)
    session = QRSession.objects.create(expires_at=expires)
    return {
        'session_token': session.session_token,
        'qr_payload': f"clubhub://qr-login/{session.session_token}",
        'status': session.status,
    }

@router.get('/auth/qr-poll/{session_token}', response=QRSessionResponse, auth=None)
def poll_qr_session(request, session_token: uuid.UUID):
    session = get_object_or_404(QRSession, session_token=session_token)
    if session.is_expired():
        session.status = 'expired'
        session.save()
    token = None
    if session.status == 'approved' and session.user:
        token = create_access_token(session.user)

    return {
        'session_token': session.session_token,
        'qr_payload': f"clubhub://qr-login/{session.session_token}",
        'status': session.status,
        'token': token,
        'user': session.user,
    }

@router.post('/auth/qr-approve', auth=AuthBearer())
def approve_qr_session(request, data: QRApproveRequest):
    session = get_object_or_404(QRSession, session_token=data.session_token)
    if session.is_expired():
        raise HttpError(400, 'Session expired')
    session.user = request.auth
    session.status = 'approved'
    session.save()
    return {'success': True}

@router.get('/users/me', response=UserSchema, auth=AuthBearer())
def get_current_user(request):
    return request.auth

@router.patch('/users/me', response=UserSchema, auth=AuthBearer())
def update_current_user(request, data: UpdateUserRequest):
    user = request.auth
    if data.name is not None:
        user.name = data.name
    if data.avatar_url is not None:
        user.avatar_url = data.avatar_url
    if data.interest_tags is not None:
        user.interest_tags = data.interest_tags
    if data.active_hub_id is not None:
        hub = get_object_or_404(Hub, id=data.active_hub_id)
        user.active_hub = hub
    if data.marketing_emails_subscribed is not None:
        user.marketing_emails_subscribed = data.marketing_emails_subscribed
    user.save()
    return user

@router.post('/users/me/push-token', auth=AuthBearer())
def register_push_token(request, data: PushTokenRequest):
    user = request.auth
    user.expo_push_token = data.expo_push_token
    user.save(update_fields=['expo_push_token'])
    return {'success': True}

@router.delete('/users/me', response={204: None}, auth=AuthBearer())
def delete_current_user(request, data: DeleteAccountRequest):
    user = request.auth
    target_phrases = ["delete my account", user.email.lower()]
    if data.confirmation.strip().lower() not in target_phrases:
        raise HttpError(400, "Confirmation phrase does not match. Please type 'delete my account' or your account email.")

    with transaction.atomic():
        # Clean up user RSVPs, check-in passes, and attendee states
        user.event_states.all().delete()

        # Clean up QR login sessions
        user.qr_sessions.all().delete()

        # Clean up event announcements authored by user
        user.announcements.all().delete()

        # Reassign events created by this user to another club officer/owner/user so club schedules remain intact
        for event in user.created_events.all():
            primary_host = event.primary_host
            reassigned = False
            if primary_host and primary_host.club:
                next_officer = primary_host.club.memberships.filter(
                    role__in=['owner', 'officer']
                ).exclude(user=user).select_related('user').first()
                if next_officer:
                    event.created_by = next_officer.user
                    event.save(update_fields=['created_by'])
                    reassigned = True
                else:
                    any_member = primary_host.club.memberships.exclude(user=user).select_related('user').first()
                    if any_member:
                        event.created_by = any_member.user
                        event.save(update_fields=['created_by'])
                        reassigned = True
            if not reassigned:
                other_user = User.objects.exclude(id=user.id).first()
                if other_user:
                    event.created_by = other_user
                    event.save(update_fields=['created_by'])

        # Clean up club memberships
        user.memberships.all().delete()

        # Permanently delete the user account
        user.delete()

    return HttpResponse(status=204)

@router.get('/users/unsubscribe/{token}', response=UnsubscribeResponse, auth=None)
def unsubscribe_by_token(request, token: uuid.UUID):
    user = User.objects.filter(calendar_sync_token=token).first()
    if not user:
        raise HttpError(404, "Invalid unsubscribe token.")
    user.marketing_emails_subscribed = False
    user.save(update_fields=['marketing_emails_subscribed'])
    return {
        'success': True,
        'message': f"You ({user.email}) have been successfully unsubscribed from marketing emails."
    }

@router.post('/users/unsubscribe', response=UnsubscribeResponse, auth=None)
def unsubscribe_email(request, email: Optional[str] = None, token: Optional[uuid.UUID] = None):
    user = None
    if token:
        user = User.objects.filter(calendar_sync_token=token).first()
    elif email:
        user = User.objects.filter(email=email.strip().lower()).first()
    elif request.auth:
        user = request.auth

    if not user:
        raise HttpError(404, "User account not found.")

    user.marketing_emails_subscribed = False
    user.save(update_fields=['marketing_emails_subscribed'])
    return {
        'success': True,
        'message': f"Successfully unsubscribed {user.email} from marketing emails."
    }
