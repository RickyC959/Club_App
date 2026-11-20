import uuid
from datetime import datetime, timezone
from django.shortcuts import get_object_or_404
from django.http import HttpResponse
from icalendar import Calendar, Event as ICalEvent
from apps.users.models import User
from .models import Event, EventState

def generate_ics_feed(request, sync_token: uuid.UUID):
    user = get_object_or_404(User, calendar_sync_token=sync_token)

    # Get all events where user RSVP is 'going' or 'interested' and not hidden
    states = EventState.objects.filter(
        user=user,
        rsvp_status__in=['going', 'interested'],
        is_hidden=False,
    ).select_related('event')

    cal = Calendar()
    cal.add('prodid', '-//ClubHub//ClubHub Calendar Sync//EN')
    cal.add('version', '2.0')
    cal.add('x-wr-calname', f"ClubHub — {user.name}")
    cal.add('x-wr-timezone', 'UTC')

    for state in states:
        event = state.event
        if event.status == 'canceled':
            continue

        primary_host = event.primary_host
        host_name = primary_host.club.name if primary_host else 'Club'

        ievent = ICalEvent()
        ievent.add('summary', f"[{host_name}] {event.title}")
        ievent.add('description', event.description or '')
        ievent.add('dtstart', event.start_time)
        ievent.add('dtend', event.end_time)
        ievent.add('location', f"{event.location_name}, {event.location_address}".strip(', '))
        ievent.add('uid', f"{event.id}@clubhub.app")
        ievent.add('status', 'CONFIRMED' if state.rsvp_status == 'going' else 'TENTATIVE')
        ievent.add('dtstamp', datetime.now(timezone.utc))

        cal.add_component(ievent)

    response = HttpResponse(cal.to_ical(), content_type='text/calendar; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="clubhub-calendar.ics"'
    return response
