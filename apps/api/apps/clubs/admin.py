from django.contrib import admin
from .models import Club, Membership, ClubInvite

class MembershipInline(admin.TabularInline):
    model = Membership
    extra = 1

@admin.register(Club)
class ClubAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'hub', 'is_verified', 'created_at')
    search_fields = ('name', 'slug', 'description')
    list_filter = ('hub', 'is_verified')
    prepopulated_fields = {'slug': ('name',)}
    inlines = [MembershipInline]

@admin.register(Membership)
class MembershipAdmin(admin.ModelAdmin):
    list_display = ('user', 'club', 'role', 'show_on_calendar', 'notif_level', 'created_at')
    search_fields = ('user__email', 'user__name', 'club__name')
    list_filter = ('role', 'show_on_calendar', 'notif_level')

@admin.register(ClubInvite)
class ClubInviteAdmin(admin.ModelAdmin):
    list_display = ('token', 'club', 'role', 'expires_at', 'used_by', 'created_at')
    list_filter = ('role', 'club')
