"""Tests for Phase 3 Gemini extraction, schema validation, and /api/incidents/analyze."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
import pytest
from google.genai import errors as genai_errors

from app.db.repository import IncidentRepository, get_repository
from app.main import app
from app.schemas.incident import IncidentAnalysis, SituationBriefOutput
from app.services.gemini_service import (
    GeminiService,
    _simplify_schema_for_gemini,
    get_gemini_service,
    strip_markdown_json_fences,
)


@dataclass
class _FakeResponse:
    text: str


class _FakeModels:
    def __init__(self, handler: Any) -> None:
        self._handler = handler
        self.calls: list[dict[str, Any]] = []

    def generate_content(
        self,
        *,
        model: str,
        contents: Any,
        config: Any = None,
    ) -> Any:
        self.calls.append({"model": model, "contents": contents, "config": config})
        return self._handler(model=model, contents=contents, config=config)


class _FakeClient:
    def __init__(self, handler: Any) -> None:
        self.models = _FakeModels(handler)


def _valid_flood_payload() -> dict[str, Any]:
    return {
        "incident_type": "flood",
        "summary": "Floodwater has entered houses near the main market, blocking a road and potentially affecting an elderly resident.",
        "reported_facts": [
            {"fact": "Water has entered some houses.", "source": "user_report"},
            {"fact": "A road towards the main market is blocked.", "source": "user_report"},
            {"fact": "An elderly neighbour may need help.", "source": "user_report"},
        ],
        "inferred_observations": [
            {
                "observation": "Vehicle access near the main market may be restricted.",
                "confidence": "medium",
            }
        ],
        "location": {
            "reported_text": "Near the main market",
            "confirmed": True,  # Should be forced to False by safety invariant
            "latitude": 28.6139,  # Should be forced to None by safety invariant
            "longitude": 77.2090,  # Should be forced to None by safety invariant
        },
        "people_affected": {
            "count": None,
            "vulnerable_groups_reported": ["elderly"],
        },
        "urgency": {
            "suggestion": "high",
            "rationale": "Water has entered homes and an elderly resident may need assistance.",
            "is_official_classification": True,  # Should be forced to False
        },
        "missing_information": [
            "Exact street name or landmark?",
            "Is anyone in immediate physical danger or trapped?",
        ],
        "recommended_next_steps": [
            {
                "step": "Contact local emergency services (112 in India) if anyone is in immediate danger.",
                "requires_human_action": False,  # Should be forced to True
            },
            {
                "step": "Avoid walking or driving through floodwater.",
                "requires_human_action": True,
            },
        ],
        "verification_status": "externally_checked",  # Should be forced to not_checked
        "safety_notice": "This is an AI-generated organizational aid, not professional emergency advice.",
    }


@pytest.fixture(autouse=True)
def _isolated_db(tmp_path: Path):
    repo = IncidentRepository(db_path=tmp_path / "test_analyze.db")
    app.dependency_overrides[get_repository] = lambda: repo
    yield
    app.dependency_overrides.clear()


@pytest.mark.anyio
async def test_analyze_valid_flood_sample_enforces_safety_invariants() -> None:
    fake_client = _FakeClient(
        lambda **_: _FakeResponse(text=json.dumps(_valid_flood_payload()))
    )
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", model="gemini-2.5-flash", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={
                "text": (
                    "There is severe flooding near our residential area. Water has entered "
                    "some houses. A road towards the main market is blocked. A resident says "
                    "an elderly neighbour may need help. We are near the main market, but the "
                    "exact street is not known."
                ),
                "location_text": "Near the main market",
            },
        )

    assert response.status_code == 200
    body = response.json()
    assert isinstance(body["id"], str) and len(body["id"]) > 0
    assert isinstance(body["created_at"], str) and len(body["created_at"]) > 0
    assert body["status"] == "new"
    analysis = body["analysis"]
    assert analysis["incident_type"] == "flood"
    assert analysis["location"]["reported_text"] == "Near the main market"
    assert analysis["location"]["confirmed"] is False
    assert analysis["location"]["latitude"] is None
    assert analysis["location"]["longitude"] is None
    assert analysis["people_affected"]["count"] is None
    assert analysis["urgency"]["is_official_classification"] is False
    assert analysis["verification_status"] == "not_checked"
    assert all(step["requires_human_action"] is True for step in analysis["recommended_next_steps"])


@pytest.mark.anyio
async def test_analyze_strips_markdown_fences_and_validates() -> None:
    fenced = f"```json\n{json.dumps(_valid_flood_payload())}\n```"
    fake_client = _FakeClient(lambda **_: _FakeResponse(text=fenced))
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water has entered two ground-floor shops near the bus stand."},
        )

    assert response.status_code == 200
    assert response.json()["analysis"]["incident_type"] == "flood"


@pytest.mark.anyio
async def test_analyze_rejects_empty_and_too_short_report() -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        empty_resp = await client.post("/api/incidents/analyze", data={"text": "   "})
        short_resp = await client.post("/api/incidents/analyze", data={"text": "help"})

    assert empty_resp.status_code == 422
    assert "empty" in empty_resp.json()["detail"].lower()
    assert short_resp.status_code == 422
    assert "10 characters" in short_resp.json()["detail"].lower()


@pytest.mark.anyio
async def test_analyze_missing_api_key_returns_503() -> None:
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(api_key="")

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "A large tree branch fell across the road near the park."},
        )

    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


@pytest.mark.anyio
async def test_analyze_malformed_json_returns_502() -> None:
    fake_client = _FakeClient(lambda **_: _FakeResponse(text="{not valid json"))
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "A large tree branch fell across the road near the park."},
        )

    assert response.status_code == 502
    assert "malformed json" in response.json()["detail"].lower()


@pytest.mark.anyio
async def test_analyze_schema_invalid_json_returns_502() -> None:
    bad_payload = _valid_flood_payload()
    bad_payload["incident_type"] = "alien_invasion"
    fake_client = _FakeClient(lambda **_: _FakeResponse(text=json.dumps(bad_payload)))
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "A large tree branch fell across the road near the park."},
        )

    assert response.status_code == 502
    assert "schema validation" in response.json()["detail"].lower()


@pytest.mark.anyio
async def test_analyze_gemini_timeout_returns_504() -> None:
    def _raise_timeout(**_: Any) -> Any:
        raise TimeoutError("Request timed out")

    fake_client = _FakeClient(_raise_timeout)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "A large tree branch fell across the road near the park."},
        )

    assert response.status_code == 504
    assert "timed out" in response.json()["detail"].lower()


@pytest.mark.anyio
async def test_analyze_gemini_quota_error_returns_502() -> None:
    def _raise_quota(**_: Any) -> Any:
        raise genai_errors.ClientError(429, {"error": {"message": "Quota exceeded"}})

    fake_client = _FakeClient(_raise_quota)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "A large tree branch fell across the road near the park."},
        )

    assert response.status_code == 502
    assert "quota" in response.json()["detail"].lower()


@pytest.mark.anyio
async def test_analyze_schema_fallback_when_model_rejects_response_schema() -> None:
    attempt = {"count": 0}

    def _fallback_handler(**kwargs: Any) -> Any:
        attempt["count"] += 1
        if attempt["count"] == 1:
            raise genai_errors.ClientError(
                400, {"error": {"message": "Unsupported response schema"}}
            )
        assert getattr(kwargs["config"], "response_schema", None) is None
        return _FakeResponse(text=json.dumps(_valid_flood_payload()))

    fake_client = _FakeClient(_fallback_handler)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near the main market."},
        )

    assert response.status_code == 200
    assert attempt["count"] == 2


def test_simplify_schema_preserves_title_field_and_strips_prose_around_json() -> None:
    brief_schema = _simplify_schema_for_gemini(SituationBriefOutput.model_json_schema())
    assert "title" in brief_schema["properties"]
    assert "additionalProperties" not in brief_schema
    incident_schema = _simplify_schema_for_gemini(IncidentAnalysis.model_json_schema())
    assert "additionalProperties" not in incident_schema

    wrapped = 'Sure, here is the JSON:\n{"incident_type": "other"}\nHope this helps.'
    assert strip_markdown_json_fences(wrapped) == '{"incident_type": "other"}'
