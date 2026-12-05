"""Tests for Phase 4 SQLite persistence, history list, detail view, and status updates."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.db.repository import IncidentRepository, get_repository
from app.main import app
from app.services.gemini_service import GeminiService, get_gemini_service


@dataclass
class _FakeResponse:
    text: str


class _FakeModels:
    def __init__(self, handler: Any) -> None:
        self._handler = handler

    def generate_content(
        self,
        *,
        model: str,
        contents: Any,
        config: Any = None,
    ) -> Any:
        return self._handler(model=model, contents=contents, config=config)


class _FakeClient:
    def __init__(self, handler: Any) -> None:
        self.models = _FakeModels(handler)


def _sample_analysis_payload(
    *,
    incident_type: str = "flood",
    suggestion: str = "high",
    summary: str = "Flooding near main market affecting houses.",
) -> dict[str, Any]:
    return {
        "incident_type": incident_type,
        "summary": summary,
        "reported_facts": [
            {"fact": "Water entered houses.", "source": "user_report"}
        ],
        "inferred_observations": [
            {"observation": "Road access may be slow.", "confidence": "medium"}
        ],
        "location": {
            "reported_text": "Near the main market",
            "confirmed": False,
            "latitude": None,
            "longitude": None,
        },
        "people_affected": {
            "count": None,
            "vulnerable_groups_reported": ["elderly"],
        },
        "urgency": {
            "suggestion": suggestion,
            "rationale": "Water entered residential area.",
            "is_official_classification": False,
        },
        "missing_information": ["Exact street name?"],
        "recommended_next_steps": [
            {
                "step": "Call 112 if anyone is in immediate danger.",
                "requires_human_action": True,
            },
            {
                "step": "Avoid walking through floodwater.",
                "requires_human_action": True,
            },
        ],
        "verification_status": "not_checked",
        "safety_notice": "This is an AI-generated organizational aid, not professional emergency advice.",
    }


@pytest.fixture
def isolated_repo(tmp_path: Path) -> IncidentRepository:
    repo = IncidentRepository(db_path=tmp_path / "test_incidents.db")
    app.dependency_overrides[get_repository] = lambda: repo
    yield repo
    app.dependency_overrides.clear()


@pytest.mark.anyio
async def test_list_incidents_empty_state(isolated_repo: IncidentRepository) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.get("/api/incidents")

    assert response.status_code == 200
    body = response.json()
    assert body["items"] == []
    assert body["total"] == 0
    assert body["metrics"] == {
        "total_reports": 0,
        "high_priority_suggestions": 0,
        "awaiting_review": 0,
    }


@pytest.mark.anyio
async def test_malformed_output_is_not_persisted(
    isolated_repo: IncidentRepository,
) -> None:
    fake_client = _FakeClient(lambda **_: _FakeResponse(text="{invalid json"))
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        analyze_resp = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near the main market."},
        )
        list_resp = await client.get("/api/incidents")

    assert analyze_resp.status_code == 502
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 0


@pytest.mark.anyio
async def test_persist_fetch_list_and_update_status_flow(
    isolated_repo: IncidentRepository,
) -> None:
    payloads = [
        _sample_analysis_payload(
            incident_type="infrastructure",
            suggestion="medium",
            summary="Fallen branch blocking one road lane.",
        ),
        _sample_analysis_payload(
            incident_type="flood",
            suggestion="high",
            summary="Severe flooding near main market.",
        ),
    ]
    index = {"i": 0}

    def _handler(**_: Any) -> _FakeResponse:
        current = payloads[index["i"]]
        index["i"] += 1
        return _FakeResponse(text=json.dumps(current))

    fake_client = _FakeClient(_handler)
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        first = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "A large branch has fallen across the road near community centre.",
                "location_text": "Near community centre",
            },
        )
        second = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "There is severe flooding near our residential area and main market.",
                "location_text": "Near main market",
            },
        )

        assert first.status_code == 200
        assert second.status_code == 200
        first_id = first.json()["id"]
        second_id = second.json()["id"]

        # List newest first
        list_resp = await client.get("/api/incidents")
        assert list_resp.status_code == 200
        list_body = list_resp.json()
        assert list_body["total"] == 2
        assert [item["id"] for item in list_body["items"]] == [second_id, first_id]
        assert list_body["metrics"] == {
            "total_reports": 2,
            "high_priority_suggestions": 1,
            "awaiting_review": 2,
        }

        # Detail endpoint
        detail_resp = await client.get(f"/api/incidents/{second_id}")
        assert detail_resp.status_code == 200
        detail_body = detail_resp.json()
        assert detail_body["id"] == second_id
        assert "severe flooding" in detail_body["raw_text"]
        assert len(detail_body["action_items"]) == 2
        assert detail_body["verification_sources"] == []

        # Status update to resolved reduces awaiting_review count
        patch_resp = await client.patch(
            f"/api/incidents/{second_id}/status",
            json={"status": "resolved"},
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["status"] == "resolved"

        invalid_patch = await client.patch(
            f"/api/incidents/{second_id}/status",
            json={"status": "dispatched_police"},
        )
        assert invalid_patch.status_code == 422

        after_list = await client.get("/api/incidents")
        assert after_list.json()["metrics"]["awaiting_review"] == 1


@pytest.mark.anyio
async def test_unknown_incident_returns_404(
    isolated_repo: IncidentRepository,
) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        get_resp = await client.get("/api/incidents/nonexistent-id")
        patch_resp = await client.patch(
            "/api/incidents/nonexistent-id/status",
            json={"status": "under_review"},
        )

    assert get_resp.status_code == 404
    assert patch_resp.status_code == 404


def test_repository_migrates_legacy_db_without_coordinate_columns(tmp_path: Path) -> None:
    import sqlite3

    db_file = tmp_path / "legacy.db"
    payload = _sample_analysis_payload(
        incident_type="flood",
        suggestion="medium",
        summary="Legacy saved incident.",
    )
    payload["location"]["latitude"] = 26.8381
    payload["location"]["longitude"] = 80.9346

    with sqlite3.connect(str(db_file)) as conn:
        conn.execute(
            """
            CREATE TABLE incidents (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                raw_text TEXT NOT NULL,
                location_text TEXT,
                incident_type TEXT NOT NULL,
                summary TEXT NOT NULL,
                urgency_suggestion TEXT NOT NULL,
                urgency_rationale TEXT NOT NULL,
                verification_status TEXT NOT NULL,
                status TEXT NOT NULL,
                analysis_json TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            INSERT INTO incidents VALUES (
                'legacy-1', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z',
                'Flooding in Lucknow', 'Lucknow', 'flood', 'Legacy saved incident.',
                'medium', 'Moderate impact', 'externally_checked', 'new', ?
            )
            """,
            (json.dumps(payload),),
        )

    migrated_repo = IncidentRepository(db_path=db_file)
    listed = migrated_repo.list_incidents()
    assert listed.total == 1
    assert listed.items[0].latitude == pytest.approx(26.8381)
    assert listed.items[0].longitude == pytest.approx(80.9346)
