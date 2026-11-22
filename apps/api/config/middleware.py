import time
import logging

logger = logging.getLogger('clubhub.performance')

class CorsMiddleware:
    """Simple CORS middleware allowing requests from Web & Mobile frontends"""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.method == 'OPTIONS':
            from django.http import HttpResponse
            response = HttpResponse()
        else:
            response = self.get_response(request)

        response['Access-Control-Allow-Origin'] = '*'
        response['Access-Control-Allow-Methods'] = 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
        response['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, X-Requested-With'
        response['Access-Control-Max-Age'] = '86400'
        return response

class PerformanceTracingMiddleware:
    """
    OpenTelemetry & W3C Server-Timing compliant middleware.
    Monitors backend execution duration, emits Server-Timing headers,
    and logs slow requests (>500ms) for APM / observability.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start_time = time.perf_counter()
        response = self.get_response(request)
        duration_ms = (time.perf_counter() - start_time) * 1000.0

        # W3C Server-Timing header (consumed by browsers, CDN, and mobile APM tools)
        existing_timing = response.get('Server-Timing', '')
        timing_entry = f'app;dur={duration_ms:.2f}'
        response['Server-Timing'] = f'{existing_timing}, {timing_entry}'.strip(', ')

        # Cache-Control optimization for public read-only hub directory
        if request.path.endswith('/hubs') and request.method == 'GET' and response.status_code == 200:
            if 'Cache-Control' not in response:
                response['Cache-Control'] = 'public, max-age=300, stale-while-revalidate=60'

        # Observability: log warnings for slow queries/endpoints (>500ms)
        if duration_ms > 500:
            logger.warning(
                f"[SLOW_REQUEST] {request.method} {request.path} took {duration_ms:.2f}ms"
            )

        return response
