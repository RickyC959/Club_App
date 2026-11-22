import uuid
from django.db import models

class Event(models.Model):
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('published', 'Published'),
        ('canceled', 'Canceled'),
    ]
    VISIBILITY_CHOICES = [
        ('hub_only', 'Hub Only'),
        ('public', 'Public'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    start_time = models.DateTimeField(db_index=True)
    end_time = models.DateTimeField(db_index=True)
    location_name = models.CharField(max_length=200)
    location_address = models.CharField(max_length=300, blank=True, default='')
    flyer_image_url = models.URLField(max_length=1000, null=True, blank=True)
    perks = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft', db_index=True)
    visibility = models.CharField(max_length=20, choices=VISIBILITY_CHOICES, default='hub_only')
    max_capacity = models.PositiveIntegerField(null=True, blank=True)
    recurrence_group_id = models.UUIDField(null=True, blank=True, db_index=True)
    created_by = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='created_events')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['status', 'start_time']),
            models.Index(fields=['status', 'end_time']),
        ]

    def __str__(self):
        return f"{self.title} ({self.start_time.strftime('%b %d, %Y %H:%M')})"

    @property
    def primary_host(self):
        return self.hosts.filter(role='primary').select_related('club').first()

    @property
    def accepted_hosts(self):
        return self.hosts.filter(status='accepted').select_related('club')

class EventHost(models.Model):
    ROLE_CHOICES = [
        ('primary', 'Primary'),
        ('co_host', 'Co-Host'),
    ]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('declined', 'Declined'),
    ]

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='hosts')
    club = models.ForeignKey('clubs.Club', on_delete=models.CASCADE, related_name='event_hosts')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='primary')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='accepted')
    can_edit = models.BooleanField(default=False)
    invited_by = models.ForeignKey('users.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='sent_host_invites')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['event', 'club'], name='unique_event_club_host')
        ]
        indexes = [
            models.Index(fields=['club', 'status']),
            models.Index(fields=['club', 'role', 'status']),
        ]

    def __str__(self):
        return f"{self.event.title} - {self.club.name} ({self.role}, {self.status})"

class EventState(models.Model):
    RSVP_CHOICES = [
        ('going', 'Going'),
        ('interested', 'Interested'),
        ('waitlisted', 'Waitlisted'),
        ('none', 'None'),
    ]

    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='event_states')
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='user_states')
    rsvp_status = models.CharField(max_length=20, choices=RSVP_CHOICES, default='none', db_index=True)
    is_hidden = models.BooleanField(default=False, db_index=True)
    checked_in_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['user', 'event'], name='unique_user_event_state')
        ]
        indexes = [
            models.Index(fields=['user', 'rsvp_status', 'is_hidden']),
            models.Index(fields=['event', 'rsvp_status']),
        ]

    def __str__(self):
        return f"{self.user.email} - {self.event.title} ({self.rsvp_status})"

class EventAnnouncement(models.Model):
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='announcements')
    author = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='announcements')
    message = models.CharField(max_length=280)
    sent_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"[{self.event.title}] {self.message[:40]}"
