import uuid
from django.db import models
from django.utils import timezone

class Club(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    hub = models.ForeignKey('hubs.Hub', on_delete=models.CASCADE, related_name='clubs')
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True, default='')
    avatar_url = models.URLField(max_length=1000, null=True, blank=True)
    tags = models.JSONField(default=list, blank=True)
    social_links = models.JSONField(default=dict, blank=True)
    is_verified = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.hub.name})"

class Membership(models.Model):
    ROLE_CHOICES = [
        ('follower', 'Follower'),
        ('member', 'Member'),
        ('officer', 'Officer'),
        ('owner', 'Owner'),
    ]
    NOTIF_CHOICES = [
        ('rsvp_only', 'RSVP Only'),
        ('all', 'All'),
        ('muted', 'Muted'),
    ]

    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='memberships')
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name='memberships')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='follower')
    show_on_calendar = models.BooleanField(default=True)
    notif_level = models.CharField(max_length=20, choices=NOTIF_CHOICES, default='rsvp_only')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['user', 'club'], name='unique_user_club_membership')
        ]
        indexes = [
            models.Index(fields=['user', 'role']),
            models.Index(fields=['user', 'show_on_calendar']),
        ]

    def __str__(self):
        return f"{self.user.email} - {self.club.name} ({self.role})"

class ClubInvite(models.Model):
    ROLE_CHOICES = [
        ('officer', 'Officer'),
        ('owner', 'Owner'),
    ]
    token = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name='invites')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='officer')
    expires_at = models.DateTimeField()
    used_by = models.ForeignKey('users.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='redeemed_invites')
    created_at = models.DateTimeField(auto_now_add=True)

    def is_expired(self):
        return timezone.now() > self.expires_at

    def __str__(self):
        return f"Invite for {self.club.name} ({self.role})"
