from ninja import NinjaAPI
from apps.users.api import router as users_router
from apps.hubs.api import router as hubs_router
from apps.clubs.api import router as clubs_router
from apps.events.api import router as events_router
from apps.flyers.api import router as flyers_router

api = NinjaAPI(
    title="ClubHub REST API",
    version="1.0.0",
    description="Calendar-first, user-centric REST API for campus and city club discovery, event scheduling, and RSVP management.",
    openapi_url="/openapi.json",
    docs_url="/docs",
)

api.add_router("", users_router)
api.add_router("", hubs_router)
api.add_router("", clubs_router)
api.add_router("", events_router)
api.add_router("", flyers_router)
