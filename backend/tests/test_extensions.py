"""Tests for High-ROI extensions, Overpass nearby facilities, situation brief, and system status."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.db.repository import IncidentRepository, get_repository
from app.main import app
from app.services.context_service import (
    OPENWEATHER_GEO_URL,
    OPENWEATHER_WEATHER_URL,
    OVERPASS_API_URL,
    PHOTON_OSM_URL,
    ContextService,
    get_context_service,
)
from app.services.gemini_service import GeminiService, get_gemini_service


@dataclass
class _FakeGeminiResponse:
    text: str


class _FakeGeminiModels:
    def __init__(self, handler: Any) -> None:
        self._handler = handler

    def generate_content(self, **kwargs: Any) -> _FakeGeminiResponse:
        return self._handler(**kwargs)


class _FakeGeminiClient:
    def __init__(self, handler: Any) -> None:
        self.models = _FakeGeminiModels(handler)


class _FakeHttpResponse:
    def __init__(self, status_code: int, json_data: Any) -> None:
        self.status_code = status_code
        self._json_data = json_data

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            req = httpx.Request("GET", "https://example.org")
            resp = httpx.Response(self.status_code, request=req)
            raise httpx.HTTPStatusError("HTTP error", request=req, response=resp)

    def json(self) -> Any:
        return self._json_data


class _FakeHttpClient:
    def __init__(self, handler: Any) -> None:
        self._handler = handler

    def get(self, url: str, *, params: dict[str, Any], timeout: float) -> Any:
        return self._handler(url=url, params=params, timeout=timeout)


def _incident_payload(
    *,
    incident_type: str = "flood",
    suggestion: str = "high",
    summary: str = "Flooding reported near main market.",
    reported_loc: str | None = "Near main market",
) -> dict[str, Any]:
    return {
        "incident_type": incident_type,
        "summary": summary,
        "reported_facts": [{"fact": "Water entered houses.", "source": "user_report"}],
        "inferred_observations": [
            {"observation": "Road access may be blocked.", "confidence": "medium"}
        ],
        "location": {
            "reported_text": reported_loc,
            "confirmed": False,
            "latitude": None,
            "longitude": None,
        },
        "people_affected": {"count": None, "vulnerable_groups_reported": ["elderly"]},
        "urgency": {
            "suggestion": suggestion,
            "rationale": "Water entered residential homes.",
            "is_official_classification": False,
        },
        "missing_information": ["Exact street name?"],
        "recommended_next_steps": [
            {"step": "Call 112 if anyone is trapped.", "requires_human_action": True},
            {"step": "Avoid walking through floodwater.", "requires_human_action": True},
        ],
        "verification_status": "not_checked",
        "safety_notice": "This is an AI-generated organizational aid, not professional emergency advice.",
    }


def _brief_payload() -> dict[str, Any]:
    return {
        "title": "Main Market Flooding & Obstruction Brief",
        "area_summary": "Multiple reports indicate waterlogging and a fallen branch slowing traffic.",
        "overlapping_facts": ["Heavy rain impacted roads near central residential zones."],
        "conflicting_or_uncertain_details": ["Exact street boundaries remain unconfirmed."],
        "shared_missing_information": ["Whether any residents need immediate evacuation."],
        "recommended_coordinator_steps": [
            {
                "step": "Verify exact street locations with local volunteers.",
                "requires_human_action": False,  # Should be forced True
            }
        ],
        "safety_notice": "Informational coordination aid only.",
    }


@pytest.fixture
def isolated_repo(tmp_path: Path) -> IncidentRepository:
    repo = IncidentRepository(db_path=tmp_path / "test_ext.db")
    app.dependency_overrides[get_repository] = lambda: repo
    yield repo
    app.dependency_overrides.clear()


@pytest.mark.anyio
async def test_checklist_persistence_and_followup_revisions(
    isolated_repo: IncidentRepository,
) -> None:
    calls = {"n": 0}

    def _gemini_handler(**_: Any) -> _FakeGeminiResponse:
        calls["n"] += 1
        if calls["n"] == 1:
            return _FakeGeminiResponse(text=json.dumps(_incident_payload()))
        return _FakeGeminiResponse(
            text=json.dumps(
                _incident_payload(
                    summary="Updated: Flooding on MG Road, Bengaluru with 2 ground-floor homes affected.",
                    reported_loc="MG Road, Bengaluru",
                )
            )
        )

    def _http_handler(*, url: str, params: dict[str, Any], timeout: float) -> _FakeHttpResponse:
        if url == OPENWEATHER_GEO_URL:
            return _FakeHttpResponse(
                200, [{"name": "Bengaluru", "state": "KA", "country": "IN", "lat": 12.9716, "lon": 77.5946}]
            )
        if url == OPENWEATHER_WEATHER_URL:
            return _FakeHttpResponse(
                200,
                {"weather": [{"description": "light rain"}], "main": {"temp": 23.0, "humidity": 80}, "wind": {"speed": 3.0}},
            )
        raise AssertionError(f"Unexpected URL {url}")

    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=_FakeGeminiClient(_gemini_handler)
    )
    app.dependency_overrides[get_context_service] = lambda: ContextService(
        weather_api_key="weather-key", http_client=_FakeHttpClient(_http_handler)
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        created = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near main market.", "location_text": "Near main market"},
        )
        assert created.status_code == 200
        inc_id = created.json()["id"]

        detail_v1 = (await client.get(f"/api/incidents/{inc_id}")).json()
        assert len(detail_v1["revisions"]) == 1
        assert detail_v1["revisions"][0]["version"] == 1
        action_id = detail_v1["action_items"][0]["id"]

        # Persist action item completion
        toggle_resp = await client.patch(
            f"/api/incidents/{inc_id}/actions/{action_id}",
            json={"status": "completed"},
        )
        assert toggle_resp.status_code == 200
        assert toggle_resp.json()["status"] == "completed"

        # Submit follow-up with refined location
        followup_resp = await client.post(
            f"/api/incidents/{inc_id}/followup",
            json={
                "followup_text": "The street is MG Road, Bengaluru. Two ground-floor houses affected.",
                "location_text": "MG Road, Bengaluru",
            },
        )
        assert followup_resp.status_code == 200
        detail_v2 = followup_resp.json()
        assert len(detail_v2["revisions"]) == 2
        assert detail_v2["revisions"][1]["version"] == 2
        assert "MG Road" in detail_v2["analysis"]["summary"]
        assert detail_v2["analysis"]["verification_status"] == "externally_checked"
        assert detail_v2["analysis"]["location"]["latitude"] == pytest.approx(12.9716)
        # Previously completed action item remains completed
        completed_items = [a for a in detail_v2["action_items"] if a["status"] == "completed"]
        assert len(completed_items) == 1


@pytest.mark.anyio
async def test_incident_filters_nearby_facilities_and_situation_brief(
    isolated_repo: IncidentRepository,
) -> None:
    calls = {"n": 0}

    def _gemini_handler(**_: Any) -> _FakeGeminiResponse:
        calls["n"] += 1
        if calls["n"] == 1:
            return _FakeGeminiResponse(
                text=json.dumps(
                    _incident_payload(
                        incident_type="flood",
                        suggestion="high",
                        summary="Flooding in Indiranagar, Bengaluru.",
                        reported_loc="Indiranagar, Bengaluru",
                    )
                )
            )
        if calls["n"] == 2:
            return _FakeGeminiResponse(
                text=json.dumps(
                    _incident_payload(
                        incident_type="infrastructure",
                        suggestion="medium",
                        summary="Fallen branch near community centre.",
                        reported_loc="Near community centre",
                    )
                )
            )
        return _FakeGeminiResponse(text=json.dumps(_brief_payload()))

    def _http_handler(*, url: str, params: dict[str, Any], timeout: float) -> _FakeHttpResponse:
        if url == OPENWEATHER_GEO_URL:
            return _FakeHttpResponse(
                200, [{"name": "Bengaluru", "state": "KA", "country": "IN", "lat": 12.9716, "lon": 77.5946}]
            )
        if url == OPENWEATHER_WEATHER_URL:
            return _FakeHttpResponse(
                200,
                {"weather": [{"description": "cloudy"}], "main": {"temp": 25.0, "humidity": 70}, "wind": {"speed": 2.1}},
            )
        if url == OVERPASS_API_URL:
            return _FakeHttpResponse(
                200,
                {
                    "elements": [
                        {
                            "type": "node",
                            "lat": 12.9730,
                            "lon": 77.5960,
                            "tags": {"amenity": "hospital", "name": "City General Hospital", "addr:street": "MG Road"},
                        },
                        {
                            "type": "way",
                            "center": {"lat": 12.9780, "lon": 77.5990},
                            "tags": {"amenity": "police", "name": "Central Police Station"},
                        },
                    ]
                },
            )
        raise AssertionError(f"Unexpected URL {url}")

    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=_FakeGeminiClient(_gemini_handler)
    )
    app.dependency_overrides[get_context_service] = lambda: ContextService(
        weather_api_key="weather-key", http_client=_FakeHttpClient(_http_handler)
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        inc1 = (
            await client.post(
                "/api/incidents/analyze",
                data={"text": "Flooding on main road in Indiranagar.", "location_text": "Indiranagar, Bengaluru"},
            )
        ).json()["id"]
        inc2 = (
            await client.post(
                "/api/incidents/analyze",
                data={"text": "Fallen branch near community centre.", "location_text": "Near community centre"},
            )
        ).json()["id"]

        # Filtered list
        filtered = (await client.get("/api/incidents?incident_type=flood&q=Indiranagar")).json()
        assert filtered["total"] == 1
        assert filtered["items"][0]["id"] == inc1
        assert filtered["items"][0]["latitude"] == pytest.approx(12.9716)
        assert filtered["metrics"]["total_reports"] == 2

        # Nearby facilities: inc1 has coords -> ok; inc2 has no coords -> no_coordinates
        nearby_ok = (await client.get(f"/api/incidents/{inc1}/nearby")).json()
        assert nearby_ok["status"] == "ok"
        assert len(nearby_ok["facilities"]) == 2
        assert nearby_ok["facilities"][0]["name"] == "City General Hospital"

        nearby_none = (await client.get(f"/api/incidents/{inc2}/nearby")).json()
        assert nearby_none["status"] == "no_coordinates"
        assert nearby_none["facilities"] == []

        # Situation brief synthesis
        bad_brief = await client.post("/api/incidents/brief", json={"incident_ids": [inc1]})
        assert bad_brief.status_code == 422

        brief_resp = await client.post("/api/incidents/brief", json={"incident_ids": [inc1, inc2]})
        assert brief_resp.status_code == 200
        brief_body = brief_resp.json()
        assert brief_body["incident_count"] == 2
        assert brief_body["brief"]["recommended_coordinator_steps"][0]["requires_human_action"] is True


@pytest.mark.anyio
async def test_system_status_endpoint_never_leaks_secrets(monkeypatch: pytest.MonkeyPatch) -> None:
    secret_val = "AIzaSySecretDoNotLeak999"
    monkeypatch.setenv("GEMINI_API_KEY", secret_val)
    monkeypatch.setenv("WEATHER_API_KEY", "owm-secret-999")

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.get("/api/system/status")

    assert resp.status_code == 200
    body = resp.json()
    assert body["gemini_configured"] is True
    assert body["weather_configured"] is True
    assert secret_val not in resp.text
    assert "owm-secret-999" not in resp.text


def test_nearby_facilities_falls_back_to_photon_when_overpass_unavailable() -> None:
    def _http_handler(*, url: str, params: dict[str, Any], timeout: float) -> _FakeHttpResponse:
        if url == OVERPASS_API_URL:
            raise httpx.ReadTimeout("Overpass busy")
        if url == PHOTON_OSM_URL:
            if params.get("osm_tag") == "amenity:hospital":
                return _FakeHttpResponse(
                    200,
                    {
                        "features": [
                            {
                                "geometry": {"coordinates": [80.928, 26.854]},
                                "properties": {
                                    "name": "Balrampur Hospital",
                                    "street": "Kaiserbagh",
                                    "city": "Lucknow",
                                },
                            },
                            {
                                "geometry": {"coordinates": [82.0, 28.0]},  # too far (>5km)
                                "properties": {"name": "Distant Hospital"},
                            },
                        ]
                    },
                )
            return _FakeHttpResponse(200, {"features": []})
        raise AssertionError(f"Unexpected URL {url}")

    svc = ContextService(http_client=_FakeHttpClient(_http_handler))
    status_val, facilities = svc.lookup_nearby_facilities(latitude=26.8381, longitude=80.9346)
    assert status_val == "ok"
    assert len(facilities) == 1
    assert facilities[0].name == "Balrampur Hospital"
    assert facilities[0].category == "hospital"
    assert facilities[0].distance_km is not None and facilities[0].distance_km < 5.0
