from django.contrib import admin
from .models import User, QRSession

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('email', 'name', 'edu_email', 'active_hub', 'is_staff', 'created_at')
    search_fields = ('email', 'edu_email', 'name')
    list_filter = ('active_hub', 'is_staff', 'is_active')
    readonly_fields = ('id', 'calendar_sync_token', 'created_at', 'updated_at')

@admin.register(QRSession)
class QRSessionAdmin(admin.ModelAdmin):
    list_display = ('session_token', 'user', 'status', 'created_at', 'expires_at')
    list_filter = ('status',)
