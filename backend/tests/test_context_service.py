"""Tests for Phase 6 ContextService weather lookup, vague-location guard, and location confirmation."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.db.repository import IncidentRepository, get_repository
from app.main import app
from app.schemas.incident import VerificationStatus
from app.services.context_service import (
    OPENWEATHER_GEO_URL,
    OPENWEATHER_WEATHER_URL,
    ContextService,
    get_context_service,
    is_vague_location,
)
from app.services.gemini_service import GeminiService, get_gemini_service


@dataclass
class _FakeGeminiResponse:
    text: str


class _FakeGeminiModels:
    def __init__(self, payload: dict[str, Any]) -> None:
        self._payload = payload

    def generate_content(self, **_: Any) -> _FakeGeminiResponse:
        return _FakeGeminiResponse(text=json.dumps(self._payload))


class _FakeGeminiClient:
    def __init__(self, payload: dict[str, Any]) -> None:
        self.models = _FakeGeminiModels(payload)


class _FakeHttpResponse:
    def __init__(self, status_code: int, json_data: Any) -> None:
        self.status_code = status_code
        self._json_data = json_data

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            req = httpx.Request("GET", "https://api.openweathermap.org")
            resp = httpx.Response(self.status_code, request=req)
            raise httpx.HTTPStatusError("HTTP error", request=req, response=resp)

    def json(self) -> Any:
        return self._json_data


class _FakeHttpClient:
    def __init__(self, handler: Any) -> None:
        self._handler = handler
        self.calls: list[str] = []

    def get(self, url: str, *, params: dict[str, Any], timeout: float) -> Any:
        self.calls.append(url)
        return self._handler(url=url, params=params, timeout=timeout)


def _sample_payload(reported_loc: str | None) -> dict[str, Any]:
    return {
        "incident_type": "flood",
        "summary": "Localized flooding reported.",
        "reported_facts": [{"fact": "Water entered houses.", "source": "user_report"}],
        "inferred_observations": [
            {"observation": "Road access may be slow.", "confidence": "medium"}
        ],
        "location": {
            "reported_text": reported_loc,
            "confirmed": False,
            "latitude": None,
            "longitude": None,
        },
        "people_affected": {"count": None, "vulnerable_groups_reported": []},
        "urgency": {
            "suggestion": "high",
            "rationale": "Water entered residential area.",
            "is_official_classification": False,
        },
        "missing_information": ["Exact street?"],
        "recommended_next_steps": [
            {
                "step": "Contact local emergency services if anyone is in danger.",
                "requires_human_action": True,
            }
        ],
        "verification_status": "not_checked",
        "safety_notice": "This is an AI-generated organizational aid, not professional emergency advice.",
    }


@pytest.fixture
def isolated_repo(tmp_path: Path) -> IncidentRepository:
    repo = IncidentRepository(db_path=tmp_path / "test_context.db")
    app.dependency_overrides[get_repository] = lambda: repo
    yield repo
    app.dependency_overrides.clear()


def test_is_vague_location_distinguishes_vague_and_specific() -> None:
    assert is_vague_location(None) is True
    assert is_vague_location("") is True
    assert is_vague_location("Near the main market") is True
    assert is_vague_location("Near the community centre") is True
    assert is_vague_location("our residential area") is True
    assert is_vague_location("Bengaluru, India") is False
    assert is_vague_location("Indiranagar, Bengaluru") is False
    assert is_vague_location("Pune") is False


@pytest.mark.anyio
async def test_unconfigured_weather_key_keeps_not_checked(
    isolated_repo: IncidentRepository,
) -> None:
    fake_http = _FakeHttpClient(lambda **_: None)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=_FakeGeminiClient(_sample_payload("Bengaluru, India"))
    )
    app.dependency_overrides[get_context_service] = lambda: ContextService(
        weather_api_key="", http_client=fake_http
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "Heavy rain and flooding reported on main road.",
                "location_text": "Bengaluru, India",
            },
        )

    assert resp.status_code == 200
    assert fake_http.calls == []
    body = resp.json()
    assert body["analysis"]["verification_status"] == "not_checked"
    detail = isolated_repo.get_incident(body["id"])
    assert detail is not None
    assert detail.verification_sources == []


@pytest.mark.anyio
async def test_vague_location_skips_weather_even_with_key(
    isolated_repo: IncidentRepository,
) -> None:
    fake_http = _FakeHttpClient(lambda **_: None)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key",
        client=_FakeGeminiClient(_sample_payload("Near the main market")),
    )
    app.dependency_overrides[get_context_service] = lambda: ContextService(
        weather_api_key="weather-key", http_client=fake_http
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "Severe flooding near our residential area and main market.",
                "location_text": "Near the main market",
            },
        )

    assert resp.status_code == 200
    assert fake_http.calls == []
    body = resp.json()
    assert body["analysis"]["location"]["confirmed"] is False
    assert body["analysis"]["location"]["latitude"] is None
    assert body["analysis"]["verification_status"] == "not_checked"


@pytest.mark.anyio
async def test_specific_location_with_weather_key_records_verification_source(
    isolated_repo: IncidentRepository,
) -> None:
    def _http_handler(*, url: str, params: dict[str, Any], timeout: float) -> _FakeHttpResponse:
        if url == OPENWEATHER_GEO_URL:
            return _FakeHttpResponse(
                200,
                [{"name": "Bengaluru", "state": "Karnataka", "country": "IN", "lat": 12.9716, "lon": 77.5946}],
            )
        if url == OPENWEATHER_WEATHER_URL:
            return _FakeHttpResponse(
                200,
                {
                    "weather": [{"description": "moderate rain"}],
                    "main": {"temp": 24.3, "humidity": 84},
                    "wind": {"speed": 4.2},
                },
            )
        raise AssertionError(f"Unexpected URL: {url}")

    fake_http = _FakeHttpClient(_http_handler)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key",
        client=_FakeGeminiClient(_sample_payload("Bengaluru, India")),
    )
    app.dependency_overrides[get_context_service] = lambda: ContextService(
        weather_api_key="weather-key", http_client=fake_http
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "Waterlogging reported on outer ring road.",
                "location_text": "Bengaluru, India",
            },
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["analysis"]["verification_status"] == "externally_checked"
    # Geocoding match remains approximate (confirmed=False) until user confirms
    assert body["analysis"]["location"]["confirmed"] is False
    assert body["analysis"]["location"]["latitude"] == pytest.approx(12.9716)
    assert body["analysis"]["location"]["longitude"] == pytest.approx(77.5946)

    detail = isolated_repo.get_incident(body["id"])
    assert detail is not None
    assert len(detail.verification_sources) == 1
    vs = detail.verification_sources[0]
    assert vs.provider == "OpenWeatherMap"
    assert vs.status == VerificationStatus.externally_checked
    assert "moderate rain" in vs.result_summary
    assert "24.3°C" in vs.result_summary


@pytest.mark.anyio
async def test_weather_provider_failure_records_unavailable_without_failing_incident(
    isolated_repo: IncidentRepository,
) -> None:
    def _failing_http(**_: Any) -> _FakeHttpResponse:
        raise httpx.ConnectTimeout("Timed out")

    fake_http = _FakeHttpClient(_failing_http)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key",
        client=_FakeGeminiClient(_sample_payload("Bengaluru, India")),
    )
    app.dependency_overrides[get_context_service] = lambda: ContextService(
        weather_api_key="weather-key", http_client=fake_http
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "Waterlogging reported on outer ring road.",
                "location_text": "Bengaluru, India",
            },
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["analysis"]["verification_status"] == "unavailable"
    detail = isolated_repo.get_incident(body["id"])
    assert detail is not None
    assert len(detail.verification_sources) == 1
    assert detail.verification_sources[0].status == VerificationStatus.unavailable


@pytest.mark.anyio
async def test_location_confirmation_endpoint_updates_and_handles_404(
    isolated_repo: IncidentRepository,
) -> None:
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key",
        client=_FakeGeminiClient(_sample_payload("Near the main market")),
    )
    app.dependency_overrides[get_context_service] = lambda: ContextService(
        weather_api_key=""
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        create_resp = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "Water entered houses near the main market.",
                "location_text": "Near the main market",
            },
        )
        inc_id = create_resp.json()["id"]

        patch_resp = await client.patch(
            f"/api/incidents/{inc_id}/location",
            json={"location_text": "Gandhi Main Market, Pune", "confirmed": True},
        )
        missing_resp = await client.patch(
            "/api/incidents/unknown-id/location",
            json={"location_text": "Pune", "confirmed": True},
        )

    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["location_text"] == "Gandhi Main Market, Pune"
    assert updated["analysis"]["location"]["reported_text"] == "Gandhi Main Market, Pune"
    assert updated["analysis"]["location"]["confirmed"] is True
    assert missing_resp.status_code == 404


def test_context_service_caches_weather_and_facilities_within_ttl() -> None:
    def _http_handler(*, url: str, params: dict[str, Any], timeout: float) -> _FakeHttpResponse:
        if url == OPENWEATHER_GEO_URL:
            return _FakeHttpResponse(
                200,
                [{"name": "Lucknow", "state": "UP", "country": "IN", "lat": 26.8381, "lon": 80.9346}],
            )
        if url == OPENWEATHER_WEATHER_URL:
            return _FakeHttpResponse(
                200,
                {"weather": [{"description": "clear sky"}], "main": {"temp": 22.0, "humidity": 55}, "wind": {"speed": 2.0}},
            )
        if "overpass" in url:
            return _FakeHttpResponse(
                200,
                {
                    "elements": [
                        {
                            "lat": 26.854,
                            "lon": 80.928,
                            "tags": {"amenity": "hospital", "name": "Balrampur Hospital"},
                        }
                    ]
                },
            )
        raise AssertionError(f"Unexpected URL {url}")

    fake_http = _FakeHttpClient(_http_handler)
    svc = ContextService(weather_api_key="weather-key", http_client=fake_http)

    first_w = svc.lookup_weather_context("Lucknow, India")
    second_w = svc.lookup_weather_context("  lucknow, india ")
    assert first_w.verification_status == VerificationStatus.externally_checked
    assert second_w == first_w
    assert len(fake_http.calls) == 2

    status1, facs1 = svc.lookup_nearby_facilities(latitude=26.8381, longitude=80.9346)
    status2, facs2 = svc.lookup_nearby_facilities(latitude=26.8381, longitude=80.9346)
    assert status1 == "ok" and status2 == "ok"
    assert len(facs1) == 1 and facs1 == facs2
    assert len(fake_http.calls) == 3
