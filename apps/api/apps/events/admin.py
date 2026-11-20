from django.contrib import admin
from .models import Event, EventHost, EventState, EventAnnouncement

class EventHostInline(admin.TabularInline):
    model = EventHost
    extra = 1

@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ('title', 'start_time', 'end_time', 'location_name', 'status', 'visibility', 'created_by')
    search_fields = ('title', 'description', 'location_name')
    list_filter = ('status', 'visibility', 'start_time')
    inlines = [EventHostInline]

@admin.register(EventHost)
class EventHostAdmin(admin.ModelAdmin):
    list_display = ('event', 'club', 'role', 'status', 'can_edit')
    search_fields = ('event__title', 'club__name')
    list_filter = ('role', 'status', 'can_edit')

@admin.register(EventState)
class EventStateAdmin(admin.ModelAdmin):
    list_display = ('user', 'event', 'rsvp_status', 'is_hidden', 'checked_in_at')
    search_fields = ('user__email', 'event__title')
    list_filter = ('rsvp_status', 'is_hidden')

@admin.register(EventAnnouncement)
class EventAnnouncementAdmin(admin.ModelAdmin):
    list_display = ('event', 'author', 'message', 'sent_at')
    search_fields = ('event__title', 'message')
