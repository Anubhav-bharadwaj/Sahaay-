"""System readiness and safety transparency route (never returns secret values)."""

from __future__ import annotations

import os

from fastapi import APIRouter

from app.schemas.incident import SystemStatusResponse
from app.services.gemini_service import DEFAULT_GEMINI_MODEL

router = APIRouter(prefix="/api/system", tags=["system"])


@router.get("/status", response_model=SystemStatusResponse)
def get_system_status() -> SystemStatusResponse:
    """Return non-secret configuration readiness and enforced safety guarantees."""
    gemini_key_set = bool(os.getenv("GEMINI_API_KEY", "").strip())
    weather_key_set = bool(os.getenv("WEATHER_API_KEY", "").strip())
    gemini_model = os.getenv("GEMINI_MODEL", "").strip() or DEFAULT_GEMINI_MODEL

    return SystemStatusResponse(
        gemini_configured=gemini_key_set,
        gemini_model=gemini_model,
        weather_configured=weather_key_set,
        weather_provider="OpenWeatherMap" if weather_key_set else "Not configured",
        geocoding_provider="OpenWeatherMap Geocoding" if weather_key_set else "Not configured",
        facilities_provider="OpenStreetMap Overpass API",
        database_type="SQLite (local persistent file)",
        image_retention="Analyzed in memory only; raw image bytes are not retained on disk",
        safety_invariants=[
            "No automatic emergency dispatch, calls, or SMS alerts",
            "User text and uploaded images are fenced as untrusted data",
            "Strict Pydantic schema validation rejects malformed or out-of-range AI JSON",
            "AI never marks a location confirmed or issues official emergency classifications",
            "External weather and nearby facilities show real provider results or honest 'Not checked' / 'Unavailable' states",
            "API keys and credentials stay server-side and are never exposed in browser payloads",
        ],
    )
