import jwt
from datetime import datetime, timedelta, timezone
from django.conf import settings
from ninja.security import HttpBearer
from apps.users.models import User

def create_access_token(user: User, expires_delta: timedelta = None) -> str:
    if expires_delta is None:
        expires_delta = timedelta(days=30)
    expire = datetime.now(timezone.utc) + expires_delta
    payload = {
        'sub': str(user.id),
        'email': user.email,
        'exp': expire,
        'iat': datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm='HS256')

class AuthBearer(HttpBearer):
    def authenticate(self, request, token):
        try:
            payload = jwt.decode(token, settings.JWT_SECRET, algorithms=['HS256'])
            user_id = payload.get('sub')
            if not user_id:
                return None
            user = User.objects.filter(id=user_id, is_active=True).first()
            return user
        except Exception:
            return None

class OptionalAuthBearer(HttpBearer):
    def authenticate(self, request, token):
        if not token:
            return None
        try:
            payload = jwt.decode(token, settings.JWT_SECRET, algorithms=['HS256'])
            user_id = payload.get('sub')
            if not user_id:
                return None
            return User.objects.filter(id=user_id, is_active=True).first()
        except Exception:
            return None
