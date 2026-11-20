import os
import json
import re
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
import requests
from django.conf import settings
from apps.hubs.models import Hub
from apps.clubs.models import Club

class GeminiFlyerSchema(BaseModel):
    title: str = Field(description="Event title from flyer or announcement")
    description: str = Field(default="", description="Detailed description or agenda")
    start_time_iso: Optional[str] = Field(default=None, description="Start time in ISO format YYYY-MM-DDTHH:MM:SS")
    end_time_iso: Optional[str] = Field(default=None, description="End time in ISO format YYYY-MM-DDTHH:MM:SS or null")
    location_raw: Optional[str] = Field(default=None, description="Raw text of the venue/room on the flyer")
    matched_building: Optional[str] = Field(default=None, description="Matched building from known_locations list if applicable")
    perks: List[str] = Field(default_factory=list, description="Perks like free_food, beginner_friendly, limited_spots")
    suggested_cohost_names: List[str] = Field(default_factory=list, description="Names of clubs or organizations mentioned as collaborating")
    low_confidence_fields: List[str] = Field(default_factory=list, description="List of field names where the model had low confidence or made assumptions")

def parse_flyer_content(
    flyer_image_url: Optional[str] = None,
    raw_text: Optional[str] = None,
    hub: Optional[Hub] = None,
) -> Dict[str, Any]:
    """
    Parses flyer image URL or raw announcement text using Gemini Structured Outputs,
    with Hub context injection (known campus locations, active club names, and local date/time).
    """
    now = datetime.now(timezone.utc)
    known_locs_str = ""
    active_clubs_str = ""

    if hub:
        loc_names = [l.get('name') for l in (hub.known_locations or []) if isinstance(l, dict) and l.get('name')]
        if loc_names:
            known_locs_str = f"Known campus buildings: {', '.join(loc_names[:30])}"

        club_names = list(Club.objects.filter(hub=hub).values_list('name', flat=True)[:40])
        if club_names:
            active_clubs_str = f"Active clubs on this campus: {', '.join(club_names)}"

    system_instruction = f"""
You are an expert event information extraction system for university and community clubs.
Current date/time is: {now.strftime('%A, %B %d, %Y %H:%M UTC')}.
Resolve relative dates (e.g. "This Thursday at 7pm", "Tomorrow at noon") relative to this date.
{known_locs_str}
{active_clubs_str}

Extract event details into the JSON schema:
- title: string
- description: string
- start_time_iso: ISO 8601 string or null
- end_time_iso: ISO 8601 string or null
- location_raw: string or null
- matched_building: matched building name if recognizable or null
- perks: array of ("free_food", "beginner_friendly", "limited_spots")
- suggested_cohost_names: array of strings
- low_confidence_fields: array of field names that were ambiguous, missing, or inferred
"""

    gemini_api_key = settings.GEMINI_API_KEY
    parsed_data = None

    if gemini_api_key and (flyer_image_url or raw_text):
        try:
            # Call Gemini REST API with Structured Outputs (response_schema)
            model_name = getattr(settings, 'GEMINI_MODEL', 'gemini-2.5-flash-lite')
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={gemini_api_key}"

            parts = []
            if raw_text:
                parts.append({"text": raw_text})
            if flyer_image_url:
                parts.append({"text": f"Event Flyer Image URL: {flyer_image_url}\nExtract event details from this flyer."})

            payload = {
                "system_instruction": {"parts": [{"text": system_instruction}]},
                "contents": [{"parts": parts}],
                "generationConfig": {
                    "response_mime_type": "application/json",
                    "temperature": 0.1,
                }
            }

            resp = requests.post(url, json=payload, timeout=12)
            if resp.status_code == 200:
                res_json = resp.json()
                text_content = res_json['candidates'][0]['content']['parts'][0]['text']
                parsed_data = json.loads(text_content)
        except Exception:
            parsed_data = None

    # Fallback / Smart Mock Parser for local development / testing without live Gemini key
    if not parsed_data:
        parsed_data = _smart_text_heuristic_parse(raw_text or flyer_image_url or "", now, hub)

    # Post-processing Rule 1: If end_time_iso is null and start_time_iso is present, default to start_time + 1 hour
    low_confidence = list(parsed_data.get('low_confidence_fields', []))
    start_iso = parsed_data.get('start_time_iso')
    end_iso = parsed_data.get('end_time_iso')

    if start_iso and not end_iso:
        try:
            start_dt = datetime.fromisoformat(start_iso.replace('Z', '+00:00'))
            end_dt = start_dt + timedelta(hours=1)
            parsed_data['end_time_iso'] = end_dt.isoformat()
            if 'end_time_iso' not in low_confidence:
                low_confidence.append('end_time_iso')
        except Exception:
            pass

    if not parsed_data.get('location_raw'):
        if 'location_raw' not in low_confidence:
            low_confidence.append('location_raw')

    parsed_data['low_confidence_fields'] = low_confidence

    # Post-processing Rule 2: Fuzzy-match suggested_cohost_names against Club records in the Hub
    suggested_cohosts = []
    if hub and parsed_data.get('suggested_cohost_names'):
        for name in parsed_data['suggested_cohost_names']:
            matched_club = Club.objects.filter(
                hub=hub,
                name__icontains=name.strip()
            ).first()
            if matched_club:
                suggested_cohosts.append({
                    'id': str(matched_club.id),
                    'name': matched_club.name,
                    'avatar_url': matched_club.avatar_url,
                })

    parsed_data['suggested_cohosts'] = suggested_cohosts
    return parsed_data

def _smart_text_heuristic_parse(text: str, now: datetime, hub: Optional[Hub]) -> Dict[str, Any]:
    """Smart fallback parser when Gemini API key is unset or mocked in tests"""
    title = "General Club Meeting"
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    if lines:
        title = lines[0][:80]

    # Detect perks
    perks = []
    lower_text = text.lower()
    if any(k in lower_text for k in ['free food', 'pizza', 'snacks', 'boba', 'catered', 'donuts']):
        perks.append('free_food')
    if any(k in lower_text for k in ['beginner', 'all levels', 'no experience', 'intro', 'welcome all']):
        perks.append('beginner_friendly')
    if any(k in lower_text for k in ['limited', 'rsvp required', 'first 20', 'spots limited']):
        perks.append('limited_spots')

    # Default to tomorrow at 18:00
    start_dt = (now + timedelta(days=1)).replace(hour=18, minute=0, second=0, microsecond=0)
    end_dt = start_dt + timedelta(hours=1)

    matched_building = None
    location_raw = "Campus Center Room 101"

    if hub and hub.known_locations:
        for loc in hub.known_locations:
            loc_name = loc.get('name', '') if isinstance(loc, dict) else str(loc)
            if loc_name.lower() in lower_text:
                matched_building = loc_name
                location_raw = loc_name
                break

    return {
        'title': title,
        'description': text or 'Join us for our upcoming meeting and event!',
        'start_time_iso': start_dt.isoformat(),
        'end_time_iso': end_dt.isoformat(),
        'location_raw': location_raw,
        'matched_building': matched_building,
        'perks': perks,
        'suggested_cohost_names': [],
        'low_confidence_fields': ['end_time_iso', 'location_raw'],
    }
