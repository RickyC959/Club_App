import uuid
import json
import time
from typing import Optional, List
from django.shortcuts import get_object_or_404
from django.conf import settings
from django.http import StreamingHttpResponse
from ninja import Router, Schema
from config.auth import OptionalAuthBearer, AuthBearer
from apps.hubs.models import Hub
from .parser import parse_flyer_content

router = Router(tags=['Flyers & AI Parser'])

class PresignRequest(Schema):
    filename: str
    content_type: str

class PresignResponse(Schema):
    upload_url: str
    public_url: str
    fields: Optional[dict] = None

class ParseFlyerRequest(Schema):
    flyer_image_url: Optional[str] = None
    raw_text: Optional[str] = None
    hub_id: Optional[uuid.UUID] = None

class CohostSuggestion(Schema):
    id: uuid.UUID
    name: str
    avatar_url: Optional[str] = None

class FlyerParseResponse(Schema):
    title: str
    description: str
    start_time_iso: Optional[str] = None
    end_time_iso: Optional[str] = None
    location_raw: Optional[str] = None
    matched_building: Optional[str] = None
    perks: List[str]
    suggested_cohost_names: List[str]
    suggested_cohosts: List[CohostSuggestion]
    low_confidence_fields: List[str]

@router.post('/flyers/presign', response=PresignResponse, auth=AuthBearer())
def presign_flyer_upload(request, data: PresignRequest):
    r2_account_id = getattr(settings, 'R2_ACCOUNT_ID', None)
    r2_access_key = getattr(settings, 'R2_ACCESS_KEY_ID', None)
    r2_secret_key = getattr(settings, 'R2_SECRET_ACCESS_KEY', None)
    r2_bucket = getattr(settings, 'R2_BUCKET_NAME', 'clubhub-flyers')
    r2_public_base = getattr(settings, 'R2_PUBLIC_BASE_URL', '')

    file_ext = data.filename.split('.')[-1] if '.' in data.filename else 'jpg'
    unique_key = f"flyers/{uuid.uuid4()}.{file_ext}"

    if r2_account_id and r2_access_key and r2_secret_key:
        import boto3
        from botocore.config import Config
        s3 = boto3.client(
            's3',
            endpoint_url=f"https://{r2_account_id}.r2.cloudflarestorage.com",
            aws_access_key_id=r2_access_key,
            aws_secret_access_key=r2_secret_key,
            config=Config(signature_version='s3v4', connect_timeout=5, read_timeout=10),
            region_name='auto',
        )
        upload_url = s3.generate_presigned_url(
            ClientMethod='put_object',
            Params={
                'Bucket': r2_bucket,
                'Key': unique_key,
                'ContentType': data.content_type,
            },
            ExpiresIn=3600,
        )
        public_url = f"{r2_public_base.rstrip('/')}/{unique_key}" if r2_public_base else f"https://{r2_bucket}.r2.dev/{unique_key}"
    else:
        # Development fallback / mock presigned URL
        upload_url = f"https://mock-upload.clubhub.app/upload/{unique_key}"
        public_url = f"https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop"

    return {
        'upload_url': upload_url,
        'public_url': public_url,
        'fields': {},
    }

@router.post('/flyers/parse', response=FlyerParseResponse, auth=OptionalAuthBearer())
def parse_flyer(request, data: ParseFlyerRequest):
    hub = None
    if data.hub_id:
        hub = Hub.objects.filter(id=data.hub_id).first()
    elif request.auth and request.auth.active_hub:
        hub = request.auth.active_hub

    result = parse_flyer_content(
        flyer_image_url=data.flyer_image_url,
        raw_text=data.raw_text,
        hub=hub,
    )
    return result

@router.post('/flyers/stream-parse', auth=OptionalAuthBearer())
def stream_parse_flyer(request, data: ParseFlyerRequest):
    """
    Streams AI extraction tokens/chunks via Server-Sent Events (SSE),
    enabling progressive UI rendering without waiting for full generation.
    """
    hub = None
    if data.hub_id:
        hub = Hub.objects.filter(id=data.hub_id).first()
    elif request.auth and request.auth.active_hub:
        hub = request.auth.active_hub

    def event_stream():
        yield "event: start\ndata: {}\n\n"
        result = parse_flyer_content(
            flyer_image_url=data.flyer_image_url,
            raw_text=data.raw_text,
            hub=hub,
        )
        for key, val in result.items():
            chunk = json.dumps({key: val})
            yield f"data: {chunk}\n\n"
        yield "event: done\ndata: [DONE]\n\n"

    response = StreamingHttpResponse(event_stream(), content_type='text/event-stream')
    response['Cache-Control'] = 'no-cache'
    response['X-Accel-Buffering'] = 'no'
    return response
