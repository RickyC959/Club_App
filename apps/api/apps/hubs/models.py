import uuid
from django.db import models

class Hub(models.Model):
    TYPE_CHOICES = [
        ('university', 'University'),
        ('city', 'City'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=100, unique=True)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='university')
    email_domain = models.CharField(max_length=100, null=True, blank=True, db_index=True)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    known_locations = models.JSONField(
        default=list,
        blank=True,
        help_text="JSON list of { 'name': 'GSU', 'address': '775 Commonwealth Ave', 'lat': 42.35, 'lng': -71.10 }"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.get_type_display()})"
