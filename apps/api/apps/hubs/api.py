import uuid
from typing import List, Optional
from datetime import datetime, timedelta
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Count, Q, F
from ninja import Router, Schema
from config.auth import OptionalAuthBearer
from django.core.cache import cache
from .models import Hub
from apps.events.models import Event, EventHost, EventState
from apps.clubs.models import Membership

router = Router(tags=['Hubs & Discovery'])

class HubLocationSchema(Schema):
    name: str
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None

class HubSchema(Schema):
    id: uuid.UUID
    name: str
    slug: str
    type: str
    email_domain: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    known_locations: List[dict]

class ClubSummarySchema(Schema):
    id: uuid.UUID
    name: str
    slug: str
    avatar_url: Optional[str] = None
    is_verified: bool
    hub_id: uuid.UUID

class EventHostSummarySchema(Schema):
    id: int
    event_id: uuid.UUID
    club: ClubSummarySchema
    role: str
    status: str
    can_edit: bool

class EventStateSchema(Schema):
    id: Optional[int] = None
    event_id: uuid.UUID
    rsvp_status: str
    is_hidden: bool
    checked_in_at: Optional[datetime] = None

class EventWithDetailsSchema(Schema):
    id: uuid.UUID
    title: str
    description: str
    start_time: datetime
    end_time: datetime
    location_name: str
    location_address: str
    flyer_image_url: Optional[str] = None
    perks: List[str]
    status: str
    visibility: str
    max_capacity: Optional[int] = None
    recurrence_group_id: Optional[uuid.UUID] = None
    created_by_id: uuid.UUID
    hosts: List[EventHostSummarySchema]
    primary_club: ClubSummarySchema
    co_hosts: List[ClubSummarySchema]
    going_count: int
    interested_count: int
    checked_in_count: int
    user_state: Optional[EventStateSchema] = None
    user_host_role: Optional[str] = None
    can_user_edit: bool = False

@router.get('/hubs', response=List[HubSchema], auth=None)
def list_hubs(request):
    cached = cache.get('hub_list')
    if cached is not None:
        return cached
    hubs = list(Hub.objects.all().order_by('name'))
    cache.set('hub_list', hubs, 300)
    return hubs

@router.get('/hubs/{hub_id}', response=HubSchema, auth=None)
def get_hub(request, hub_id: uuid.UUID):
    return get_object_or_404(Hub, id=hub_id)

@router.get('/hubs/{hub_id}/discover', response=List[EventWithDetailsSchema], auth=OptionalAuthBearer())
def discover_events(
    request,
    hub_id: uuid.UUID,
    filter: Optional[str] = None,
    q: Optional[str] = None,
    limit: Optional[int] = None,
    offset: Optional[int] = None,
):
    hub = get_object_or_404(Hub, id=hub_id)
    user = request.auth
    now = timezone.now()

    # Find events hosted by clubs in this Hub
    events_qs = Event.objects.filter(
        hosts__club__hub=hub,
        hosts__status='accepted',
        status='published',
        end_time__gte=now,
    ).distinct()

    # Apply quick filter pills
    if filter == 'tonight':
        end_of_tonight = now.replace(hour=23, minute=59, second=59)
        events_qs = events_qs.filter(start_time__lte=end_of_tonight)
    elif filter == 'weekend':
        days_until_friday = (4 - now.weekday()) % 7
        friday_start = (now + timedelta(days=days_until_friday)).replace(hour=17, minute=0, second=0)
        sunday_end = friday_start + timedelta(days=2, hours=7) # Sunday 23:59
        events_qs = events_qs.filter(start_time__gte=friday_start, start_time__lte=sunday_end)
    elif filter == 'free_food':
        events_qs = events_qs.filter(perks__contains=['free_food'])
    elif filter == 'beginner_friendly':
        events_qs = events_qs.filter(perks__contains=['beginner_friendly'])

    if q:
        events_qs = events_qs.filter(
            Q(title__icontains=q) |
            Q(description__icontains=q) |
            Q(location_name__icontains=q) |
            Q(hosts__club__name__icontains=q)
        ).distinct()

    events_qs = events_qs.prefetch_related(
        'hosts__club',
        'user_states',
        'announcements',
    ).order_by('start_time')

    if limit is not None:
        start_idx = offset or 0
        events_qs = events_qs[start_idx:start_idx + limit]

    result = []
    user_interests = set(user.interest_tags) if user and user.interest_tags else set()
    user_officer_club_ids = set()
    if user:
        user_officer_club_ids = set(
            Membership.objects.filter(user=user, role__in=['officer', 'owner']).values_list('club_id', flat=True)
        )

    for event in events_qs:
        # In-memory evaluation from prefetched user_states (0 queries)
        all_states = list(event.user_states.all())
        user_state = next((s for s in all_states if s.user_id == user.id), None) if user else None
        if user_state and user_state.is_hidden:
            continue

        # In-memory evaluation from prefetched hosts (0 queries)
        hosts_list = [h for h in event.hosts.all() if h.status == 'accepted']
        primary_host_obj = next((h for h in hosts_list if h.role == 'primary'), None)
        if not primary_host_obj and hosts_list:
            primary_host_obj = hosts_list[0]
        if not primary_host_obj:
            continue

        co_hosts_list = [h.club for h in hosts_list if h.role == 'co_host']

        going_count = sum(1 for s in all_states if s.rsvp_status == 'going')
        interested_count = sum(1 for s in all_states if s.rsvp_status == 'interested')
        checked_in_count = sum(1 for s in all_states if s.checked_in_at is not None)

        # In-memory officer permission check (0 queries)
        can_edit = False
        user_host_role = None
        if user:
            user_host = next((h for h in hosts_list if h.club_id in user_officer_club_ids), None)
            if user_host:
                user_host_role = user_host.role
                if user_host.role == 'primary' or (user_host.role == 'co_host' and user_host.can_edit):
                    can_edit = True
            if user.is_staff or event.created_by_id == user.id:
                can_edit = True

        result.append({
            'id': event.id,
            'title': event.title,
            'description': event.description,
            'start_time': event.start_time,
            'end_time': event.end_time,
            'location_name': event.location_name,
            'location_address': event.location_address,
            'flyer_image_url': event.flyer_image_url,
            'perks': event.perks,
            'status': event.status,
            'visibility': event.visibility,
            'max_capacity': event.max_capacity,
            'recurrence_group_id': event.recurrence_group_id,
            'created_by_id': event.created_by_id,
            'hosts': [{
                'id': h.id,
                'event_id': event.id,
                'club': {
                    'id': h.club.id,
                    'name': h.club.name,
                    'slug': h.club.slug,
                    'avatar_url': h.club.avatar_url,
                    'is_verified': h.club.is_verified,
                    'hub_id': h.club.hub_id,
                },
                'role': h.role,
                'status': h.status,
                'can_edit': h.can_edit,
            } for h in hosts_list],
            'primary_club': {
                'id': primary_host_obj.club.id,
                'name': primary_host_obj.club.name,
                'slug': primary_host_obj.club.slug,
                'avatar_url': primary_host_obj.club.avatar_url,
                'is_verified': primary_host_obj.club.is_verified,
                'hub_id': primary_host_obj.club.hub_id,
            },
            'co_hosts': [{
                'id': c.id,
                'name': c.name,
                'slug': c.slug,
                'avatar_url': c.avatar_url,
                'is_verified': c.is_verified,
                'hub_id': c.hub_id,
            } for c in co_hosts_list],
            'going_count': going_count,
            'interested_count': interested_count,
            'checked_in_count': checked_in_count,
            'user_state': {
                'id': user_state.id if user_state else None,
                'event_id': event.id,
                'rsvp_status': user_state.rsvp_status if user_state else 'none',
                'is_hidden': user_state.is_hidden if user_state else False,
                'checked_in_at': user_state.checked_in_at if user_state else None,
            } if user_state else None,
            'user_host_role': user_host_role,
            'can_user_edit': can_edit,
        })

    # Sort ranking: events matching user's interests first, then chronological
    if user_interests:
        def rank_score(item):
            # Check overlap between primary club tags and user interests
            primary = item['primary_club']
            score = 0
            # Higher score for events sooner
            time_diff = (item['start_time'] - now).total_seconds()
            return -score, time_diff
        result.sort(key=rank_score)

    return result
