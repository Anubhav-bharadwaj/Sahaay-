"""Tests for Phase 5 image upload validation, sanitization, and Gemini Vision flow."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.db.repository import IncidentRepository, get_repository
from app.main import app
from app.routes.incidents import MAX_IMAGE_BYTES
from app.services.gemini_service import GeminiService, get_gemini_service

VALID_PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
VALID_JPEG_BYTES = b"\xff\xd8\xff\xe0" + b"\x00" * 64
VALID_WEBP_BYTES = b"RIFF\x24\x00\x00\x00WEBP" + b"\x00" * 64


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


def _valid_image_analysis_payload() -> dict[str, Any]:
    return {
        "incident_type": "infrastructure",
        "summary": "A large fallen branch appears to block one road lane near the community centre.",
        "reported_facts": [
            {"fact": "A large branch fell across the road.", "source": "user_report"}
        ],
        "inferred_observations": [
            {
                "observation": "Attached photo appears consistent with a road obstruction.",
                "confidence": "medium",
            }
        ],
        "location": {
            "reported_text": "Near community centre",
            "confirmed": True,  # Should be forced to False (image does not prove location)
            "latitude": 12.9716,
            "longitude": 77.5946,
        },
        "people_affected": {
            "count": None,
            "vulnerable_groups_reported": [],
        },
        "urgency": {
            "suggestion": "medium",
            "rationale": "One lane appears obstructed.",
            "is_official_classification": True,  # Should be forced to False
        },
        "missing_information": ["Exact road name and whether anyone is injured?"],
        "recommended_next_steps": [
            {
                "step": "Keep a safe distance and report the obstruction to local authorities.",
                "requires_human_action": True,
            }
        ],
        "verification_status": "externally_checked",  # Should be forced to not_checked
        "safety_notice": "This is an AI-generated organizational aid, not professional emergency advice.",
    }


@pytest.fixture
def isolated_repo(tmp_path: Path) -> IncidentRepository:
    repo = IncidentRepository(db_path=tmp_path / "test_images.db")
    app.dependency_overrides[get_repository] = lambda: repo
    yield repo
    app.dependency_overrides.clear()


@pytest.mark.anyio
async def test_valid_png_upload_passes_part_to_gemini_and_records_safe_metadata(
    isolated_repo: IncidentRepository,
) -> None:
    fake_client = _FakeClient(
        lambda **_: _FakeResponse(text=json.dumps(_valid_image_analysis_payload()))
    )
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={
                "text": "A large branch has fallen across the road near the community centre.",
                "location_text": "Near community centre",
            },
            files={
                "image": ("../../branch photo.png", VALID_PNG_BYTES, "image/png"),
            },
        )

    assert response.status_code == 200
    body = response.json()
    incident_id = body["id"]
    # Image must not independently prove location or verification
    assert body["analysis"]["location"]["confirmed"] is False
    assert body["analysis"]["location"]["latitude"] is None
    assert body["analysis"]["verification_status"] == "not_checked"

    # Gemini received multimodal list [prompt, Part]
    assert len(fake_client.models.calls) == 1
    contents = fake_client.models.calls[0]["contents"]
    assert isinstance(contents, list) and len(contents) == 2

    # Evidence metadata stored safely with sanitized filename
    detail = isolated_repo.get_incident(incident_id)
    assert detail is not None
    assert len(detail.evidence) == 1
    assert detail.evidence[0].file_name == "branch_photo.png"
    assert detail.evidence[0].mime_type == "image/png"
    assert detail.evidence[0].storage_path == "analyzed-in-memory://not-retained"


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("filename", "content", "mime_type"),
    [
        ("scene.jpg", VALID_JPEG_BYTES, "image/jpeg"),
        ("scene.webp", VALID_WEBP_BYTES, "image/webp"),
    ],
)
async def test_valid_jpeg_and_webp_uploads_accepted(
    isolated_repo: IncidentRepository,
    filename: str,
    content: bytes,
    mime_type: str,
) -> None:
    fake_client = _FakeClient(
        lambda **_: _FakeResponse(text=json.dumps(_valid_image_analysis_payload()))
    )
    app.dependency_overrides[get_gemini_service] = lambda: GeminiService(
        api_key="test-key", client=fake_client
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "A fallen branch is blocking one lane of the road."},
            files={"image": (filename, content, mime_type)},
        )

    assert response.status_code == 200


@pytest.mark.anyio
async def test_disallowed_file_extension_or_mime_rejected(
    isolated_repo: IncidentRepository,
) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        txt_resp = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near the main market."},
            files={"image": ("notes.txt", b"hello world", "text/plain")},
        )
        svg_resp = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near the main market."},
            files={"image": ("bad.svg", b"<svg></svg>", "image/svg+xml")},
        )

    assert txt_resp.status_code == 422
    assert svg_resp.status_code == 422
    assert isolated_repo.list_incidents().total == 0


@pytest.mark.anyio
async def test_spoofed_png_magic_bytes_rejected(
    isolated_repo: IncidentRepository,
) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near the main market."},
            files={"image": ("fake.png", b"NOT_A_REAL_PNG_FILE", "image/png")},
        )

    assert response.status_code == 422
    assert "do not match" in response.json()["detail"].lower()
    assert isolated_repo.list_incidents().total == 0


@pytest.mark.anyio
async def test_oversized_and_empty_image_rejected(
    isolated_repo: IncidentRepository,
) -> None:
    oversized = VALID_PNG_BYTES + (b"\x00" * MAX_IMAGE_BYTES)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        big_resp = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near the main market."},
            files={"image": ("big.png", oversized, "image/png")},
        )
        empty_resp = await client.post(
            "/api/incidents/analyze",
            data={"text": "Water entered houses near the main market."},
            files={"image": ("empty.png", b"", "image/png")},
        )

    assert big_resp.status_code == 413
    assert "5 mb" in big_resp.json()["detail"].lower()
    assert empty_resp.status_code == 422
    assert "empty" in empty_resp.json()["detail"].lower()
    assert isolated_repo.list_incidents().total == 0
