import uuid
from typing import List, Optional, Dict, Any
from datetime import timedelta
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.http import HttpResponse
from django.db.models import Count, Q
from ninja import Router, Schema
from ninja.errors import HttpError
from config.auth import AuthBearer, OptionalAuthBearer
from .models import Club, Membership, ClubInvite
from apps.hubs.models import Hub

router = Router(tags=['Clubs & Memberships'])

class ClubSummarySchema(Schema):
    id: uuid.UUID
    name: str
    slug: str
    avatar_url: Optional[str] = None
    is_verified: bool
    hub_id: uuid.UUID

class ClubWithRoleSchema(ClubSummarySchema):
    description: Optional[str] = ''
    tags: List[str]
    user_role: Optional[str] = None
    show_on_calendar: bool = True
    notif_level: str = 'rsvp_only'
    pending_collab_count: int = 0

class HubSummarySchema(Schema):
    id: uuid.UUID
    name: str
    slug: str
    type: str

class ClubDetailSchema(Schema):
    id: uuid.UUID
    name: str
    slug: str
    description: str
    avatar_url: Optional[str] = None
    tags: List[str]
    social_links: Dict[str, Any]
    is_verified: bool
    hub: HubSummarySchema
    user_role: Optional[str] = None
    show_on_calendar: bool = True
    notif_level: str = 'rsvp_only'
    follower_count: int = 0
    member_count: int = 0

class UpdateClubRequest(Schema):
    description: Optional[str] = None
    avatar_url: Optional[str] = None
    tags: Optional[List[str]] = None
    social_links: Optional[Dict[str, Any]] = None

class MembershipSchema(Schema):
    id: int
    user_id: uuid.UUID
    club_id: uuid.UUID
    role: str
    show_on_calendar: bool
    notif_level: str

class UpdateMembershipRequest(Schema):
    show_on_calendar: Optional[bool] = None
    notif_level: Optional[str] = None

class CreateInviteRequest(Schema):
    role: str = 'officer'

class ClubInviteSchema(Schema):
    token: uuid.UUID
    club_id: uuid.UUID
    role: str
    expires_at: str
    invite_url: str

@router.get('/clubs', response=List[ClubWithRoleSchema], auth=OptionalAuthBearer())
def list_clubs(
    request,
    hub_id: Optional[uuid.UUID] = None,
    managed_only: bool = False,
    limit: Optional[int] = None,
    offset: Optional[int] = None,
):
    user = request.auth
    qs = Club.objects.all().select_related('hub')
    if hub_id:
        qs = qs.filter(hub_id=hub_id)

    if managed_only:
        if not user:
            return []
        qs = qs.filter(memberships__user=user, memberships__role__in=['officer', 'owner'])

    if limit is not None:
        start_idx = offset or 0
        qs = qs[start_idx:start_idx + limit]

    user_memberships = {}
    pending_counts = {}
    if user:
        user_memberships = {
            m.club_id: m
            for m in Membership.objects.filter(user=user)
        }
        officer_club_ids = [cid for cid, m in user_memberships.items() if m.role in ['officer', 'owner']]
        if officer_club_ids:
            from apps.events.models import EventHost
            rows = EventHost.objects.filter(
                club_id__in=officer_club_ids, role='co_host', status='pending'
            ).values('club_id').annotate(c=Count('id'))
            pending_counts = {r['club_id']: r['c'] for r in rows}

    result = []
    for club in qs.order_by('name'):
        m = user_memberships.get(club.id)
        user_role = m.role if m else None
        show_on_cal = m.show_on_calendar if m else True
        notif = m.notif_level if m else 'rsvp_only'
        pending_collabs = pending_counts.get(club.id, 0)

        result.append({
            'id': club.id,
            'name': club.name,
            'slug': club.slug,
            'avatar_url': club.avatar_url,
            'is_verified': club.is_verified,
            'hub_id': club.hub_id,
            'description': club.description,
            'tags': club.tags,
            'user_role': user_role,
            'show_on_calendar': show_on_cal,
            'notif_level': notif,
            'pending_collab_count': pending_collabs,
        })
    return result

@router.get('/clubs/{slug}', response=ClubDetailSchema, auth=OptionalAuthBearer())
def get_club(request, slug: str):
    club = get_object_or_404(Club.objects.select_related('hub'), slug=slug)
    user = request.auth
    user_role = None
    show_on_cal = True
    notif = 'rsvp_only'

    if user:
        m = club.memberships.filter(user=user).first()
        if m:
            user_role = m.role
            show_on_cal = m.show_on_calendar
            notif = m.notif_level

    follower_count = club.memberships.count()
    member_count = club.memberships.filter(role__in=['member', 'officer', 'owner']).count()

    return {
        'id': club.id,
        'name': club.name,
        'slug': club.slug,
        'description': club.description,
        'avatar_url': club.avatar_url,
        'tags': club.tags,
        'social_links': club.social_links or {},
        'is_verified': club.is_verified,
        'hub': {
            'id': club.hub.id,
            'name': club.hub.name,
            'slug': club.hub.slug,
            'type': club.hub.type,
        },
        'user_role': user_role,
        'show_on_calendar': show_on_cal,
        'notif_level': notif,
        'follower_count': follower_count,
        'member_count': member_count,
    }

@router.patch('/clubs/{slug}', response=ClubDetailSchema, auth=AuthBearer())
def update_club(request, slug: str, data: UpdateClubRequest):
    club = get_object_or_404(Club, slug=slug)
    user = request.auth
    # Enforce officer permission
    is_officer = club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()
    if not is_officer and not user.is_staff:
        raise HttpError(403, 'Only club officers may update settings')

    if data.description is not None:
        club.description = data.description
    if data.avatar_url is not None:
        club.avatar_url = data.avatar_url
    if data.tags is not None:
        club.tags = data.tags
    if data.social_links is not None:
        club.social_links = data.social_links
    club.save()

    return get_club(request, slug)

@router.post('/clubs/{club_id}/follow', response=MembershipSchema, auth=AuthBearer())
def follow_club(request, club_id: uuid.UUID):
    club = get_object_or_404(Club, id=club_id)
    user = request.auth
    membership, created = Membership.objects.get_or_create(
        user=user,
        club=club,
        defaults={
            'role': 'follower',
            'show_on_calendar': True,
            'notif_level': 'rsvp_only',
        }
    )
    return {
        'id': membership.id,
        'user_id': membership.user_id,
        'club_id': membership.club_id,
        'role': membership.role,
        'show_on_calendar': membership.show_on_calendar,
        'notif_level': membership.notif_level,
    }

@router.delete('/clubs/{club_id}/follow', auth=AuthBearer())
def unfollow_club(request, club_id: uuid.UUID):
    club = get_object_or_404(Club, id=club_id)
    Membership.objects.filter(user=request.auth, club=club).delete()
    return HttpResponse(status=204)

@router.patch('/clubs/{club_id}/membership', response=MembershipSchema, auth=AuthBearer())
def update_membership(request, club_id: uuid.UUID, data: UpdateMembershipRequest):
    club = get_object_or_404(Club, id=club_id)
    membership, created = Membership.objects.get_or_create(
        user=request.auth,
        club=club,
        defaults={'role': 'follower'}
    )
    if data.show_on_calendar is not None:
        membership.show_on_calendar = data.show_on_calendar
    if data.notif_level is not None:
        membership.notif_level = data.notif_level
    membership.save()

    return {
        'id': membership.id,
        'user_id': membership.user_id,
        'club_id': membership.club_id,
        'role': membership.role,
        'show_on_calendar': membership.show_on_calendar,
        'notif_level': membership.notif_level,
    }

@router.post('/clubs/{club_id}/invites', response=ClubInviteSchema, auth=AuthBearer())
def create_invite(request, club_id: uuid.UUID, data: CreateInviteRequest):
    club = get_object_or_404(Club, id=club_id)
    user = request.auth
    is_officer = club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()
    if not is_officer and not user.is_staff:
        raise HttpError(403, 'Only officers can generate invite links')

    expires = timezone.now() + timedelta(hours=48)
    invite = ClubInvite.objects.create(
        club=club,
        role=data.role if data.role in ['officer', 'owner'] else 'officer',
        expires_at=expires,
    )
    invite_url = f"https://clubhub.app/invites/{invite.token}"
    return {
        'token': invite.token,
        'club_id': invite.club_id,
        'role': invite.role,
        'expires_at': invite.expires_at.isoformat(),
        'invite_url': invite_url,
    }

@router.post('/invites/{token}/accept', response=MembershipSchema, auth=AuthBearer())
def accept_invite(request, token: uuid.UUID):
    invite = get_object_or_404(ClubInvite, token=token)
    if invite.is_expired():
        raise HttpError(400, 'Invite link has expired')
    if invite.used_by:
        raise HttpError(400, 'Invite link has already been used')

    user = request.auth
    membership, created = Membership.objects.get_or_create(
        user=user,
        club=invite.club,
        defaults={'role': invite.role}
    )
    membership.role = invite.role
    membership.save()

    invite.used_by = user
    invite.save()

    return {
        'id': membership.id,
        'user_id': membership.user_id,
        'club_id': membership.club_id,
        'role': membership.role,
        'show_on_calendar': membership.show_on_calendar,
        'notif_level': membership.notif_level,
    }
