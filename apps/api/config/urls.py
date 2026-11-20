from django.contrib import admin
from django.urls import path
from django.http import JsonResponse
from config.api import api
from apps.events.ics import generate_ics_feed

def openapi_schema_view(request):
    """Direct root OpenAPI schema endpoint for client generation"""
    return JsonResponse(api.get_openapi_schema())

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/openapi.json', openapi_schema_view),
    path('api/v1/calendar/<uuid:sync_token>.ics', generate_ics_feed),
    path('api/v1/', api.urls),
]
