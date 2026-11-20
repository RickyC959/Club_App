import uuid
from typing import List, Optional
from datetime import datetime, timedelta, timezone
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

class PushTokenRequest(Schema):
    expo_push_token: str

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
    user, created = User.objects.get_or_create(
        email=email,
        defaults={
            'name': data.name or email.split('@')[0].capitalize(),
            'edu_email': data.edu_email.strip().lower() if data.edu_email else None,
        }
    )
    if data.name and not user.name:
        user.name = data.name
    if data.edu_email and not user.edu_email:
        user.edu_email = data.edu_email.strip().lower()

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
    user.save()
    return user

@router.post('/users/me/push-token', auth=AuthBearer())
def register_push_token(request, data: PushTokenRequest):
    user = request.auth
    user.expo_push_token = data.expo_push_token
    user.save(update_fields=['expo_push_token'])
    return {'success': True}
