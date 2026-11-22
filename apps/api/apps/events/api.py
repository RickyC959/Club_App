import uuid
import csv
from typing import List, Optional, Literal
from datetime import datetime, timedelta
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.http import HttpResponse
from django.db import transaction
from django.db.models import Q
from ninja import Router, Schema, Status
from ninja.errors import HttpError
from config.auth import AuthBearer, OptionalAuthBearer
from .models import Event, EventHost, EventState, EventAnnouncement
from apps.clubs.models import Club, Membership
from apps.users.models import User

router = Router(tags=['Events & Calendar'])

class ClubSummarySchema(Schema):
    id: uuid.UUID
    name: str
    slug: str
    avatar_url: Optional[str] = None
    is_verified: bool
    hub_id: uuid.UUID

class EventHostSchema(Schema):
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
    hosts: List[EventHostSchema]
    primary_club: ClubSummarySchema
    co_hosts: List[ClubSummarySchema]
    going_count: int
    interested_count: int
    checked_in_count: int
    user_state: Optional[EventStateSchema] = None
    user_host_role: Optional[str] = None
    can_user_edit: bool = False

class CreateEventRequest(Schema):
    title: str
    description: Optional[str] = ''
    start_time: datetime
    end_time: datetime
    location_name: str
    location_address: Optional[str] = ''
    flyer_image_url: Optional[str] = None
    perks: Optional[List[str]] = []
    status: Optional[str] = 'draft'
    visibility: Optional[str] = 'hub_only'
    max_capacity: Optional[int] = None
    primary_club_id: uuid.UUID
    co_host_club_ids: Optional[List[uuid.UUID]] = []

class BulkRecurringRequest(CreateEventRequest):
    frequency: Optional[str] = 'weekly'
    occurrences_count: Optional[int] = 4
    excluded_dates: Optional[List[str]] = [] # YYYY-MM-DD

class UpdateEventRequest(Schema):
    title: Optional[str] = None
    description: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    location_name: Optional[str] = None
    location_address: Optional[str] = None
    flyer_image_url: Optional[str] = None
    perks: Optional[List[str]] = None
    status: Optional[str] = None
    visibility: Optional[str] = None
    max_capacity: Optional[int] = None

class UpdateEventStateRequest(Schema):
    rsvp_status: Optional[Literal['going', 'interested', 'waitlisted', 'none']] = None
    is_hidden: Optional[bool] = None

class InviteCoHostRequest(Schema):
    club_id: uuid.UUID
    can_edit: bool = False

class UpdateHostRequest(Schema):
    status: Optional[str] = None # 'accepted' | 'declined'
    can_edit: Optional[bool] = None

class AttendeeUserSchema(Schema):
    id: uuid.UUID
    name: str
    email: str
    avatar_url: Optional[str] = None

class AttendeeSchema(Schema):
    id: int
    user: AttendeeUserSchema
    rsvp_status: str
    checked_in_at: Optional[datetime] = None

class CreateAnnouncementRequest(Schema):
    message: str

class EventAnnouncementSchema(Schema):
    id: int
    event_id: uuid.UUID
    author_id: uuid.UUID
    author_name: str
    message: str
    sent_at: datetime

class CheckInRequest(Schema):
    user_id: Optional[uuid.UUID] = None

def _format_event_payload(
    event: Event,
    user: Optional[User],
    user_officer_club_ids: Optional[set] = None,
) -> dict:
    if hasattr(event, '_prefetched_objects_cache') and 'hosts' in event._prefetched_objects_cache:
        hosts_list = list(event.hosts.all())
    else:
        hosts_list = list(event.hosts.select_related('club'))

    accepted_hosts = [h for h in hosts_list if h.status == 'accepted']
    primary_host_obj = next((h for h in hosts_list if h.role == 'primary'), None)
    if not primary_host_obj and hosts_list:
        primary_host_obj = hosts_list[0]

    co_hosts_list = [h.club for h in accepted_hosts if h.role == 'co_host']

    if hasattr(event, '_prefetched_objects_cache') and 'user_states' in event._prefetched_objects_cache:
        all_states = list(event.user_states.all())
        going_count = sum(1 for s in all_states if s.rsvp_status == 'going')
        interested_count = sum(1 for s in all_states if s.rsvp_status == 'interested')
        checked_in_count = sum(1 for s in all_states if s.checked_in_at is not None)
        user_state = next((s for s in all_states if s.user_id == user.id), None) if user else None
    else:
        going_count = event.user_states.filter(rsvp_status='going').count()
        interested_count = event.user_states.filter(rsvp_status='interested').count()
        checked_in_count = event.user_states.filter(checked_in_at__isnull=False).count()
        user_state = event.user_states.filter(user=user).first() if user else None

    can_edit = False
    user_host_role = None

    if user:
        if user_officer_club_ids is None:
            user_officer_club_ids = set(
                Membership.objects.filter(user=user, role__in=['officer', 'owner']).values_list('club_id', flat=True)
            )

        for h in hosts_list:
            if h.club_id in user_officer_club_ids:
                if h.role == 'primary':
                    user_host_role = 'primary'
                    can_edit = True
                    break
                elif h.role == 'co_host' and h.status == 'accepted':
                    if user_host_role is None:
                        user_host_role = 'co_host'
                    if h.can_edit:
                        can_edit = True
        if user.is_staff or event.created_by_id == user.id:
            can_edit = True

    return {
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
        } if primary_host_obj else None,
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
    }

@router.get('/me/calendar', response=List[EventWithDetailsSchema], auth=AuthBearer())
def get_user_calendar(
    request,
    mode: str = 'my_schedule',
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    limit: Optional[int] = None,
    offset: Optional[int] = None,
):
    user = request.auth
    now = timezone.now()

    if mode == 'my_schedule':
        # Strictly user's going/interested events
        events_qs = Event.objects.filter(
            user_states__user=user,
            user_states__rsvp_status__in=['going', 'interested'],
            user_states__is_hidden=False,
            status='published',
        )
    else:
        # All followed clubs with show_on_calendar=True + user's RSVPs
        followed_clubs = Club.objects.filter(
            memberships__user=user,
            memberships__show_on_calendar=True,
        )
        events_qs = Event.objects.filter(
            Q(hosts__club__in=followed_clubs, hosts__status='accepted') |
            Q(user_states__user=user, user_states__rsvp_status__in=['going', 'interested']),
            status='published',
        ).exclude(
            user_states__user=user,
            user_states__is_hidden=True,
        )

    # Core Invariant: Strictly deduplicate events by event_id
    events_qs = events_qs.distinct()

    if start_date:
        try:
            start_dt = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
            events_qs = events_qs.filter(end_time__gte=start_dt)
        except Exception:
            pass
    else:
        events_qs = events_qs.filter(end_time__gte=now)

    if end_date:
        try:
            end_dt = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
            events_qs = events_qs.filter(start_time__lte=end_dt)
        except Exception:
            pass

    events_qs = events_qs.order_by('start_time').prefetch_related('hosts__club', 'user_states')
    if limit is not None:
        start_idx = offset or 0
        events_qs = events_qs[start_idx:start_idx + limit]

    user_officer_club_ids = set(
        Membership.objects.filter(user=user, role__in=['officer', 'owner']).values_list('club_id', flat=True)
    )
    return [_format_event_payload(ev, user, user_officer_club_ids) for ev in events_qs]

@router.post('/events', response={201: EventWithDetailsSchema}, auth=AuthBearer())
def create_event(request, data: CreateEventRequest):
    user = request.auth
    primary_club = get_object_or_404(Club, id=data.primary_club_id)
    # Check officer permissions
    is_officer = primary_club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()
    if not is_officer and not user.is_staff:
        raise HttpError(403, 'You must be an officer of the primary club to create events')

    with transaction.atomic():
        event = Event.objects.create(
            title=data.title,
            description=data.description or '',
            start_time=data.start_time,
            end_time=data.end_time,
            location_name=data.location_name,
            location_address=data.location_address or '',
            flyer_image_url=data.flyer_image_url,
            perks=data.perks or [],
            status=data.status or 'draft',
            visibility=data.visibility or 'hub_only',
            max_capacity=data.max_capacity,
            created_by=user,
        )
        # Create primary host
        EventHost.objects.create(
            event=event,
            club=primary_club,
            role='primary',
            status='accepted',
            can_edit=True,
            invited_by=user,
        )
        # Invite co-hosts
        if data.co_host_club_ids:
            for cid in data.co_host_club_ids:
                if cid != primary_club.id:
                    co_club = Club.objects.filter(id=cid).first()
                    if co_club:
                        EventHost.objects.create(
                            event=event,
                            club=co_club,
                            role='co_host',
                            status='pending',
                            can_edit=False,
                            invited_by=user,
                        )

    return Status(201, _format_event_payload(event, user))

@router.post('/events/bulk-recurring', response={201: List[EventWithDetailsSchema]}, auth=AuthBearer())
def create_bulk_recurring_events(request, data: BulkRecurringRequest):
    user = request.auth
    primary_club = get_object_or_404(Club, id=data.primary_club_id)
    is_officer = primary_club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()
    if not is_officer and not user.is_staff:
        raise HttpError(403, 'Only officers of the primary club can create recurring events')

    recurrence_id = uuid.uuid4()
    duration = data.end_time - data.start_time
    excluded_set = set(data.excluded_dates or [])

    created_events = []
    occurrences = data.occurrences_count or 4

    with transaction.atomic():
        for i in range(occurrences):
            curr_start = data.start_time + timedelta(days=7 * i)
            curr_end = curr_start + duration
            date_key = curr_start.strftime('%Y-%m-%d')

            if date_key in excluded_set:
                continue

            event = Event.objects.create(
                title=data.title,
                description=data.description or '',
                start_time=curr_start,
                end_time=curr_end,
                location_name=data.location_name,
                location_address=data.location_address or '',
                flyer_image_url=data.flyer_image_url,
                perks=data.perks or [],
                status=data.status or 'draft',
                visibility=data.visibility or 'hub_only',
                max_capacity=data.max_capacity,
                recurrence_group_id=recurrence_id,
                created_by=user,
            )
            EventHost.objects.create(
                event=event,
                club=primary_club,
                role='primary',
                status='accepted',
                can_edit=True,
                invited_by=user,
            )
            if data.co_host_club_ids:
                for cid in data.co_host_club_ids:
                    if cid != primary_club.id:
                        co_club = Club.objects.filter(id=cid).first()
                        if co_club:
                            EventHost.objects.create(
                                event=event,
                                club=co_club,
                                role='co_host',
                                status='pending',
                                can_edit=False,
                                invited_by=user,
                            )
            created_events.append(event)

    return Status(201, [_format_event_payload(ev, user) for ev in created_events])

@router.get('/events/{event_id}', response=EventWithDetailsSchema, auth=OptionalAuthBearer())
def get_event(request, event_id: uuid.UUID):
    event = get_object_or_404(Event.objects.prefetch_related('hosts__club', 'user_states'), id=event_id)
    return _format_event_payload(event, request.auth)

@router.patch('/events/{event_id}', response=EventWithDetailsSchema, auth=AuthBearer())
def update_event(request, event_id: uuid.UUID, data: UpdateEventRequest):
    event = get_object_or_404(Event, id=event_id)
    user = request.auth

    # Check edit permissions: primary host officer OR accepted co-host officer with can_edit=True
    primary_host = event.hosts.filter(role='primary').first()
    is_primary_officer = primary_host and primary_host.club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()

    co_host_can_edit = event.hosts.filter(
        role='co_host',
        status='accepted',
        can_edit=True,
        club__memberships__user=user,
        club__memberships__role__in=['officer', 'owner']
    ).exists()

    if not is_primary_officer and not co_host_can_edit and not user.is_staff and event.created_by_id != user.id:
        raise HttpError(403, 'You do not have permission to edit this event')

    for field, val in data.dict(exclude_unset=True).items():
        setattr(event, field, val)
    event.save()

    return _format_event_payload(event, user)

@router.delete('/events/{event_id}', auth=AuthBearer())
def cancel_event(request, event_id: uuid.UUID):
    event = get_object_or_404(Event, id=event_id)
    user = request.auth

    # Core Rule: Only primary host officer can cancel/delete
    primary_host = event.hosts.filter(role='primary').first()
    is_primary_officer = primary_host and primary_host.club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()

    if not is_primary_officer and not user.is_staff and event.created_by_id != user.id:
        raise HttpError(403, 'Only the primary hosting club can cancel or delete this event')

    event.status = 'canceled'
    event.save(update_fields=['status'])
    return HttpResponse(status=204)

@router.put('/events/{event_id}/state', response=EventStateSchema, auth=AuthBearer())
def update_event_state(request, event_id: uuid.UUID, data: UpdateEventStateRequest):
    event = get_object_or_404(Event, id=event_id)
    user = request.auth

    with transaction.atomic():
        state, created = EventState.objects.select_for_update().get_or_create(
            user=user,
            event=event,
            defaults={'rsvp_status': 'none', 'is_hidden': False}
        )

        if data.is_hidden is not None:
            state.is_hidden = data.is_hidden

        if data.rsvp_status is not None:
            new_status = data.rsvp_status
            if new_status == 'going' and event.max_capacity:
                current_going = EventState.objects.filter(event=event, rsvp_status='going').exclude(id=state.id).count()
                if current_going >= event.max_capacity:
                    new_status = 'waitlisted'
            state.rsvp_status = new_status

        state.save()

    return {
        'id': state.id,
        'event_id': state.event_id,
        'rsvp_status': state.rsvp_status,
        'is_hidden': state.is_hidden,
        'checked_in_at': state.checked_in_at,
    }

@router.post('/events/{event_id}/hosts', response={201: EventHostSchema}, auth=AuthBearer())
def invite_co_host(request, event_id: uuid.UUID, data: InviteCoHostRequest):
    event = get_object_or_404(Event, id=event_id)
    user = request.auth
    primary_host = event.hosts.filter(role='primary').first()
    if not primary_host or not primary_host.club.memberships.filter(user=user, role__in=['officer', 'owner']).exists():
        if not user.is_staff and event.created_by_id != user.id:
            raise HttpError(403, 'Only the primary host can invite co-hosts')

    co_club = get_object_or_404(Club, id=data.club_id)
    if primary_host and primary_host.club_id == co_club.id:
        raise HttpError(400, 'Cannot invite the primary host club as a co-host')

    host, created = EventHost.objects.get_or_create(
        event=event,
        club=co_club,
        defaults={
            'role': 'co_host',
            'status': 'pending',
            'can_edit': data.can_edit,
            'invited_by': user,
        }
    )
    if not created:
        if host.role == 'primary':
            raise HttpError(400, 'Cannot invite the primary host club as a co-host')
        host.status = 'pending'
        host.can_edit = data.can_edit
        host.save()

    return Status(201, {
        'id': host.id,
        'event_id': event.id,
        'club': {
            'id': co_club.id,
            'name': co_club.name,
            'slug': co_club.slug,
            'avatar_url': co_club.avatar_url,
            'is_verified': co_club.is_verified,
            'hub_id': co_club.hub_id,
        },
        'role': host.role,
        'status': host.status,
        'can_edit': host.can_edit,
    })

@router.patch('/events/{event_id}/hosts/{club_id}', response=EventHostSchema, auth=AuthBearer())
def update_host_status(request, event_id: uuid.UUID, club_id: uuid.UUID, data: UpdateHostRequest):
    event = get_object_or_404(Event, id=event_id)
    host = get_object_or_404(EventHost.objects.select_related('club'), event=event, club_id=club_id)
    user = request.auth

    is_club_officer = host.club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()
    primary_host = event.hosts.filter(role='primary').first()
    is_primary_officer = primary_host and primary_host.club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()

    if data.status is not None:
        if not is_club_officer and not user.is_staff:
            raise HttpError(403, 'Only an officer of the invited club can accept or decline this collab')
        host.status = data.status

    if data.can_edit is not None:
        if not is_primary_officer and not user.is_staff:
            raise HttpError(403, 'Only the primary host can grant or revoke edit permissions')
        host.can_edit = data.can_edit

    host.save()

    return {
        'id': host.id,
        'event_id': event.id,
        'club': {
            'id': host.club.id,
            'name': host.club.name,
            'slug': host.club.slug,
            'avatar_url': host.club.avatar_url,
            'is_verified': host.club.is_verified,
            'hub_id': host.club.hub_id,
        },
        'role': host.role,
        'status': host.status,
        'can_edit': host.can_edit,
    }

@router.delete('/events/{event_id}/hosts/{club_id}', auth=AuthBearer())
def remove_host(request, event_id: uuid.UUID, club_id: uuid.UUID):
    event = get_object_or_404(Event, id=event_id)
    host = get_object_or_404(EventHost, event=event, club_id=club_id)
    user = request.auth

    if host.role == 'primary':
        raise HttpError(400, 'Cannot remove primary host from event')

    is_club_officer = host.club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()
    primary_host = event.hosts.filter(role='primary').first()
    is_primary_officer = primary_host and primary_host.club.memberships.filter(user=user, role__in=['officer', 'owner']).exists()

    if not is_club_officer and not is_primary_officer and not user.is_staff:
        raise HttpError(403, 'Permission denied')

    host.delete()
    return HttpResponse(status=204)

@router.get('/events/{event_id}/attendees', response=List[AttendeeSchema], auth=AuthBearer())
def list_attendees(request, event_id: uuid.UUID):
    event = get_object_or_404(Event, id=event_id)
    user = request.auth
    # Check if officer of any host club
    is_officer = event.hosts.filter(status='accepted', club__memberships__user=user, club__memberships__role__in=['officer', 'owner']).exists()
    if not is_officer and not user.is_staff and event.created_by_id != user.id:
        raise HttpError(403, 'Only club officers can view attendees roster')

    states = event.user_states.filter(rsvp_status__in=['going', 'interested', 'waitlisted']).select_related('user')
    return [{
        'id': s.id,
        'user': {
            'id': s.user.id,
            'name': s.user.name,
            'email': s.user.email,
            'avatar_url': s.user.avatar_url,
        },
        'rsvp_status': s.rsvp_status,
        'checked_in_at': s.checked_in_at,
    } for s in states]

@router.get('/events/{event_id}/attendees.csv', auth=AuthBearer())
def export_attendees_csv(request, event_id: uuid.UUID):
    event = get_object_or_404(Event, id=event_id)
    user = request.auth
    is_officer = event.hosts.filter(status='accepted', club__memberships__user=user, club__memberships__role__in=['officer', 'owner']).exists()
    if not is_officer and not user.is_staff and event.created_by_id != user.id:
        raise HttpError(403, 'Unauthorized')

    states = event.user_states.filter(rsvp_status__in=['going', 'interested', 'waitlisted']).select_related('user').order_by('rsvp_status', 'user__name')

    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = f'attachment; filename="attendees-{event.id}.csv"'

    writer = csv.writer(response)
    writer.writerow(['Name', 'Email', 'RSVP Status', 'Checked In At'])
    for s in states:
        writer.writerow([
            s.user.name,
            s.user.email,
            s.rsvp_status,
            s.checked_in_at.isoformat() if s.checked_in_at else 'No',
        ])

    return response

@router.post('/events/{event_id}/checkin', auth=AuthBearer())
def checkin_attendee(request, event_id: uuid.UUID, data: Optional[CheckInRequest] = None):
    event = get_object_or_404(Event, id=event_id)
    caller = request.auth
    target_user = caller

    if data and data.user_id:
        # Officer manual check-in
        is_officer = event.hosts.filter(status='accepted', club__memberships__user=caller, club__memberships__role__in=['officer', 'owner']).exists()
        if not is_officer and not caller.is_staff:
            raise HttpError(403, 'Only officers can manually check in other users')
        target_user = get_object_or_404(User, id=data.user_id)

    now = timezone.now()
    state, created = EventState.objects.get_or_create(
        user=target_user,
        event=event,
        defaults={'rsvp_status': 'going', 'checked_in_at': now}
    )
    state.checked_in_at = now
    if state.rsvp_status != 'going':
        state.rsvp_status = 'going'
    state.save()

    return {
        'success': True,
        'checked_in_at': now.isoformat(),
        'user_id': str(target_user.id),
    }

@router.post('/events/{event_id}/announcements', response={201: EventAnnouncementSchema}, auth=AuthBearer())
def create_announcement(request, event_id: uuid.UUID, data: CreateAnnouncementRequest):
    event = get_object_or_404(Event, id=event_id)
    user = request.auth
    # Core Rule: Officer of primary or accepted co-host
    is_authorized = event.hosts.filter(
        status='accepted',
        club__memberships__user=user,
        club__memberships__role__in=['officer', 'owner']
    ).exists()
    if not is_authorized and not user.is_staff and event.created_by_id != user.id:
        raise HttpError(403, 'Only hosting officers can send announcements')

    announcement = EventAnnouncement.objects.create(
        event=event,
        author=user,
        message=data.message.strip(),
    )

    # Core Rule: Targeted notifications strictly scoped to going and interested users, deduplicated per (user_id, event_id)
    target_users = User.objects.filter(
        event_states__event=event,
        event_states__rsvp_status__in=['going', 'interested'],
        event_states__is_hidden=False,
    ).exclude(expo_push_token__isnull=True).exclude(expo_push_token='').distinct()

    # Dispatch to Expo push API in background or queue
    import requests
    push_messages = []
    for u in target_users:
        push_messages.append({
            'to': u.expo_push_token,
            'sound': 'default',
            'title': f"Update: {event.title}",
            'body': announcement.message,
            'data': {'event_id': str(event.id), 'type': 'event_announcement'},
        })

    if push_messages:
        try:
            requests.post('https://exp.host/--/api/v2/push/send', json=push_messages, timeout=3)
        except Exception:
            pass # Non-blocking push send

    return Status(201, {
        'id': announcement.id,
        'event_id': event.id,
        'author_id': user.id,
        'author_name': user.name,
        'message': announcement.message,
        'sent_at': announcement.sent_at,
    })
