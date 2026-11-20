from django.contrib import admin
from .models import Hub

@admin.register(Hub)
class HubAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'type', 'email_domain', 'created_at')
    search_fields = ('name', 'slug', 'email_domain')
    list_filter = ('type',)
    prepopulated_fields = {'slug': ('name',)}
