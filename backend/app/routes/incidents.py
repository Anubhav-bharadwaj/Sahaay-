"""Incident analysis, persistence, follow-up, nearby context, and brief API routes."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.concurrency import run_in_threadpool

from app.db.repository import IncidentRepository, get_repository
from app.schemas.incident import (
    ActionItemRecord,
    AnalyzeIncidentResponse,
    FollowUpRequest,
    IncidentDetailResponse,
    IncidentListResponse,
    IncidentType,
    NearbyFacilitiesResponse,
    SituationBriefRequest,
    SituationBriefResponse,
    UpdateActionItemRequest,
    UpdateIncidentStatusRequest,
    UpdateLocationConfirmationRequest,
    UrgencyLevel,
    VerificationStatus,
    WorkflowStatus,
)
from app.services.context_service import ContextService, get_context_service
from app.services.gemini_service import (
    GeminiNotConfiguredError,
    GeminiService,
    GeminiUpstreamError,
    GeminiValidationError,
    get_gemini_service,
)

MAX_REPORT_TEXT_LENGTH = 5000
MIN_REPORT_TEXT_LENGTH = 10
MAX_LOCATION_TEXT_LENGTH = 300
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB

ALLOWED_IMAGE_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}

ALLOWED_IMAGE_EXTENSIONS = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


def _sanitize_filename(raw_name: str | None) -> str:
    base_name = Path(raw_name or "attachment").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base_name).strip("._")
    if not cleaned:
        return "attachment"
    return cleaned[:80]


def _detect_image_mime_from_magic(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


async def _validate_optional_image(
    image: UploadFile | None,
) -> tuple[bytes, str, str] | None:
    """Validate optional uploaded image by extension, MIME type, size, and magic bytes."""
    if image is None:
        return None

    raw_filename = (image.filename or "").strip()
    raw_content_type = (image.content_type or "").strip().lower()

    data = await image.read(MAX_IMAGE_BYTES + 1)
    await image.close()

    if not raw_filename and len(data) == 0:
        return None

    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Uploaded image file is empty.",
        )

    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Uploaded image exceeds the 5 MB size limit.",
        )

    ext = Path(raw_filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Unsupported image file type. Allowed formats: JPEG, PNG, and WebP.",
        )

    if raw_content_type and raw_content_type not in ALLOWED_IMAGE_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Unsupported image MIME type. Allowed types: image/jpeg, image/png, image/webp.",
        )

    detected_mime = _detect_image_mime_from_magic(data)
    if detected_mime is None or detected_mime != ALLOWED_IMAGE_EXTENSIONS[ext]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Uploaded file contents do not match a valid JPEG, PNG, or WebP image.",
        )

    safe_name = _sanitize_filename(raw_filename)
    return data, detected_mime, safe_name


def _apply_context_lookup(
    *,
    analysis,
    location_for_lookup: str | None,
    context_service: ContextService,
):
    context_result = context_service.lookup_weather_context(location_for_lookup)
    verification_metadata: tuple[str, str | None, str, str, VerificationStatus] | None = None

    if context_result.verification_status == VerificationStatus.externally_checked:
        updated_location = analysis.location.model_copy(
            update={
                "latitude": context_result.resolved_latitude,
                "longitude": context_result.resolved_longitude,
                "confirmed": False,
            }
        )
        analysis = analysis.model_copy(
            update={
                "location": updated_location,
                "verification_status": VerificationStatus.externally_checked,
            }
        )
    elif context_result.verification_status == VerificationStatus.unavailable:
        analysis = analysis.model_copy(
            update={"verification_status": VerificationStatus.unavailable}
        )

    if (
        context_result.provider is not None
        and context_result.retrieved_at is not None
        and context_result.result_summary is not None
    ):
        verification_metadata = (
            context_result.provider,
            context_result.source_url,
            context_result.retrieved_at,
            context_result.result_summary,
            context_result.verification_status,
        )

    return analysis, verification_metadata


def _raise_gemini_http_error(exc: Exception) -> None:
    if isinstance(exc, GeminiNotConfiguredError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    if isinstance(exc, GeminiUpstreamError):
        code = (
            status.HTTP_504_GATEWAY_TIMEOUT
            if exc.is_timeout
            else status.HTTP_502_BAD_GATEWAY
        )
        raise HTTPException(status_code=code, detail=str(exc)) from exc
    if isinstance(exc, GeminiValidationError):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    raise exc


@router.post("/analyze", response_model=AnalyzeIncidentResponse)
async def analyze_incident_endpoint(
    text: str = Form(default=""),
    location_text: str | None = Form(default=None),
    image: UploadFile | None = File(default=None),
    gemini_service: GeminiService = Depends(get_gemini_service),
    context_service: ContextService = Depends(get_context_service),
    repository: IncidentRepository = Depends(get_repository),
) -> AnalyzeIncidentResponse:
    """Validate report text and optional image, extract facts via Gemini, and persist."""
    cleaned_text = text.strip()
    if not cleaned_text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Incident description cannot be empty.",
        )
    if len(cleaned_text) < MIN_REPORT_TEXT_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Please provide at least {MIN_REPORT_TEXT_LENGTH} characters describing what happened.",
        )
    if len(cleaned_text) > MAX_REPORT_TEXT_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Incident description must be {MAX_REPORT_TEXT_LENGTH} characters or fewer.",
        )

    cleaned_location = location_text.strip() if location_text else None
    if cleaned_location == "":
        cleaned_location = None
    if cleaned_location is not None and len(cleaned_location) > MAX_LOCATION_TEXT_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Location text must be {MAX_LOCATION_TEXT_LENGTH} characters or fewer.",
        )

    validated_image = await _validate_optional_image(image)
    image_bytes: bytes | None = None
    image_mime_type: str | None = None
    evidence_metadata: tuple[str, str, str] | None = None
    if validated_image is not None:
        image_bytes, image_mime_type, safe_name = validated_image
        evidence_metadata = (
            safe_name,
            image_mime_type,
            "analyzed-in-memory://not-retained",
        )

    try:
        analysis = await run_in_threadpool(
            gemini_service.analyze_report,
            text=cleaned_text,
            location_text=cleaned_location,
            image_bytes=image_bytes,
            image_mime_type=image_mime_type,
        )
    except (GeminiNotConfiguredError, GeminiUpstreamError, GeminiValidationError) as exc:
        _raise_gemini_http_error(exc)

    effective_location = cleaned_location or analysis.location.reported_text
    analysis, verification_metadata = await run_in_threadpool(
        _apply_context_lookup,
        analysis=analysis,
        location_for_lookup=effective_location,
        context_service=context_service,
    )

    saved = await run_in_threadpool(
        repository.create_incident,
        raw_text=cleaned_text,
        location_text=cleaned_location,
        analysis=analysis,
        evidence_metadata=evidence_metadata,
        verification_metadata=verification_metadata,
    )

    return AnalyzeIncidentResponse(
        id=saved.id,
        created_at=saved.created_at,
        status=saved.status,
        analysis=saved.analysis,
    )


@router.get("", response_model=IncidentListResponse)
def list_incidents_endpoint(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    incident_type: IncidentType | None = Query(default=None),
    urgency: UrgencyLevel | None = Query(default=None),
    verification_status: VerificationStatus | None = Query(default=None),
    status_filter: WorkflowStatus | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None, max_length=200),
    repository: IncidentRepository = Depends(get_repository),
) -> IncidentListResponse:
    """List saved incidents (newest first) with optional filters and stored metrics."""
    return repository.list_incidents(
        limit=limit,
        offset=offset,
        incident_type=incident_type,
        urgency=urgency,
        verification_status=verification_status,
        status=status_filter,
        q=q,
    )


@router.post("/brief", response_model=SituationBriefResponse)
def synthesize_situation_brief_endpoint(
    payload: SituationBriefRequest,
    gemini_service: GeminiService = Depends(get_gemini_service),
    repository: IncidentRepository = Depends(get_repository),
) -> SituationBriefResponse:
    """Synthesize 2-10 saved incidents into a cautious coordinator situation brief."""
    unique_ids = list(dict.fromkeys(i.strip() for i in payload.incident_ids if i.strip()))
    if len(unique_ids) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Please select at least 2 distinct saved incidents to synthesize a brief.",
        )

    incidents: list[IncidentDetailResponse] = []
    for inc_id in unique_ids:
        rec = repository.get_incident(inc_id)
        if rec is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Incident '{inc_id}' was not found.",
            )
        incidents.append(rec)

    try:
        brief = gemini_service.synthesize_situation_brief(incidents=incidents)
    except (GeminiNotConfiguredError, GeminiUpstreamError, GeminiValidationError) as exc:
        _raise_gemini_http_error(exc)

    return SituationBriefResponse(
        incident_count=len(incidents),
        incident_ids=[inc.id for inc in incidents],
        generated_at=datetime.now(timezone.utc).isoformat(),
        brief=brief,
    )


@router.get("/{incident_id}", response_model=IncidentDetailResponse)
def get_incident_endpoint(
    incident_id: str,
    repository: IncidentRepository = Depends(get_repository),
) -> IncidentDetailResponse:
    """Fetch a single saved incident report and its metadata."""
    record = repository.get_incident(incident_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found.",
        )
    return record


@router.post("/{incident_id}/followup", response_model=IncidentDetailResponse)
def followup_incident_endpoint(
    incident_id: str,
    payload: FollowUpRequest,
    gemini_service: GeminiService = Depends(get_gemini_service),
    context_service: ContextService = Depends(get_context_service),
    repository: IncidentRepository = Depends(get_repository),
) -> IncidentDetailResponse:
    """Answer missing-information questions, re-analyze with Gemini, and record a new revision."""
    existing = repository.get_incident(incident_id)
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found.",
        )

    cleaned_followup = payload.followup_text.strip()
    if len(cleaned_followup) < 3:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Follow-up details must be at least 3 characters.",
        )

    cleaned_loc = (
        payload.location_text.strip()
        if payload.location_text and payload.location_text.strip()
        else existing.location_text
    )
    combined_text = f"{existing.raw_text}\n\n[Follow-up update]: {cleaned_followup}"
    if len(combined_text) > MAX_REPORT_TEXT_LENGTH:
        combined_text = combined_text[-MAX_REPORT_TEXT_LENGTH:]

    try:
        analysis = gemini_service.analyze_report(
            text=combined_text,
            location_text=cleaned_loc,
        )
    except (GeminiNotConfiguredError, GeminiUpstreamError, GeminiValidationError) as exc:
        _raise_gemini_http_error(exc)

    effective_location = cleaned_loc or analysis.location.reported_text
    analysis, verification_metadata = _apply_context_lookup(
        analysis=analysis,
        location_for_lookup=effective_location,
        context_service=context_service,
    )

    updated = repository.apply_followup(
        incident_id,
        followup_text=cleaned_followup,
        location_text=cleaned_loc,
        analysis=analysis,
        verification_metadata=verification_metadata,
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found.",
        )
    return updated


@router.patch("/{incident_id}/status", response_model=IncidentDetailResponse)
def update_incident_status_endpoint(
    incident_id: str,
    payload: UpdateIncidentStatusRequest,
    repository: IncidentRepository = Depends(get_repository),
) -> IncidentDetailResponse:
    """Update the demo workflow status of a saved incident."""
    updated = repository.update_status(incident_id, payload.status)
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found.",
        )
    return updated


@router.patch(
    "/{incident_id}/actions/{action_id}", response_model=ActionItemRecord
)
def update_action_item_endpoint(
    incident_id: str,
    action_id: str,
    payload: UpdateActionItemRequest,
    repository: IncidentRepository = Depends(get_repository),
) -> ActionItemRecord:
    """Persist completion state of an action checklist item."""
    updated = repository.update_action_item_status(
        incident_id, action_id, payload.status
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Action item not found.",
        )
    return updated


@router.patch("/{incident_id}/location", response_model=IncidentDetailResponse)
def update_incident_location_endpoint(
    incident_id: str,
    payload: UpdateLocationConfirmationRequest,
    context_service: ContextService = Depends(get_context_service),
    repository: IncidentRepository = Depends(get_repository),
) -> IncidentDetailResponse:
    """Allow user confirmation or correction of reported location text, running context lookup if specific."""
    existing = repository.get_incident(incident_id)
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found.",
        )

    cleaned_loc = (
        payload.location_text.strip()
        if payload.location_text is not None and payload.location_text.strip()
        else existing.location_text
    )

    lat: float | None = None
    lon: float | None = None
    ver_status: VerificationStatus | None = None
    verification_metadata: tuple[str, str | None, str, str, VerificationStatus] | None = None

    if cleaned_loc:
        context_result = context_service.lookup_weather_context(cleaned_loc)
        if context_result.verification_status == VerificationStatus.externally_checked:
            lat = context_result.resolved_latitude
            lon = context_result.resolved_longitude
            ver_status = VerificationStatus.externally_checked
        elif context_result.verification_status == VerificationStatus.unavailable:
            ver_status = VerificationStatus.unavailable

        if (
            context_result.provider is not None
            and context_result.retrieved_at is not None
            and context_result.result_summary is not None
        ):
            verification_metadata = (
                context_result.provider,
                context_result.source_url,
                context_result.retrieved_at,
                context_result.result_summary,
                context_result.verification_status,
            )

    try:
        updated = repository.update_location_confirmation(
            incident_id,
            location_text=payload.location_text,
            confirmed=payload.confirmed,
            latitude=lat,
            longitude=lon,
            verification_status=ver_status,
            verification_metadata=verification_metadata,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found.",
        )
    return updated


@router.get("/{incident_id}/nearby", response_model=NearbyFacilitiesResponse)
def get_nearby_facilities_endpoint(
    incident_id: str,
    context_service: ContextService = Depends(get_context_service),
    repository: IncidentRepository = Depends(get_repository),
) -> NearbyFacilitiesResponse:
    """Lookup real nearby emergency facilities via OpenStreetMap Overpass API when coordinates exist."""
    record = repository.get_incident(incident_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found.",
        )

    now = datetime.now(timezone.utc).isoformat()
    lat = record.analysis.location.latitude
    lon = record.analysis.location.longitude
    disclaimer = (
        "OpenStreetMap directory result — facility operating status and capacity are not confirmed."
    )

    if lat is None or lon is None:
        return NearbyFacilitiesResponse(
            incident_id=incident_id,
            status="no_coordinates",
            provider="OpenStreetMap Overpass API",
            retrieved_at=now,
            disclaimer=disclaimer,
            facilities=[],
        )

    lookup_status, facilities = context_service.lookup_nearby_facilities(
        latitude=lat,
        longitude=lon,
    )
    return NearbyFacilitiesResponse(
        incident_id=incident_id,
        status=lookup_status,
        provider="OpenStreetMap Overpass API",
        retrieved_at=now,
        disclaimer=disclaimer,
        facilities=facilities,
    )
