"""SQLite row-to-Pydantic mappers for SAHAAY AI persistence."""

from __future__ import annotations

import sqlite3
from typing import Sequence

from app.schemas.incident import (
    ActionItemRecord,
    EvidenceRecord,
    IncidentAnalysis,
    IncidentDetailResponse,
    IncidentRevisionRecord,
    IncidentSummaryItem,
    IncidentType,
    UrgencyLevel,
    VerificationSourceRecord,
    VerificationStatus,
    WorkflowStatus,
)


def row_to_evidence(row: sqlite3.Row) -> EvidenceRecord:
    """Hydrate an EvidenceRecord from a SQLite row."""
    return EvidenceRecord(
        id=str(row["id"]),
        incident_id=str(row["incident_id"]),
        file_name=str(row["file_name"]),
        mime_type=str(row["mime_type"]),
        storage_path=str(row["storage_path"]),
        created_at=str(row["created_at"]),
    )


def row_to_verification_source(row: sqlite3.Row) -> VerificationSourceRecord:
    """Hydrate a VerificationSourceRecord from a SQLite row."""
    return VerificationSourceRecord(
        id=str(row["id"]),
        incident_id=str(row["incident_id"]),
        provider=str(row["provider"]),
        source_url=row["source_url"],
        retrieved_at=str(row["retrieved_at"]),
        result_summary=str(row["result_summary"]),
        status=VerificationStatus(str(row["status"])),
    )


def row_to_action_item(row: sqlite3.Row) -> ActionItemRecord:
    """Hydrate an ActionItemRecord from a SQLite row."""
    return ActionItemRecord(
        id=str(row["id"]),
        incident_id=str(row["incident_id"]),
        description=str(row["description"]),
        status=str(row["status"]),
        requires_human_action=bool(row["requires_human_action"]),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
    )


def row_to_revision(row: sqlite3.Row) -> IncidentRevisionRecord:
    """Hydrate an IncidentRevisionRecord from a SQLite row."""
    return IncidentRevisionRecord(
        id=str(row["id"]),
        incident_id=str(row["incident_id"]),
        version=int(row["version"]),
        followup_text=row["followup_text"],
        summary=str(row["summary"]),
        created_at=str(row["created_at"]),
    )


def row_to_incident_summary(row: sqlite3.Row) -> IncidentSummaryItem:
    """Hydrate an IncidentSummaryItem directly from indexed columns without JSON parsing."""
    raw_lat = row["latitude"]
    raw_lon = row["longitude"]
    lat = float(raw_lat) if isinstance(raw_lat, (int, float)) else None
    lon = float(raw_lon) if isinstance(raw_lon, (int, float)) else None
    return IncidentSummaryItem(
        id=str(row["id"]),
        created_at=str(row["created_at"]),
        location_text=row["location_text"],
        latitude=lat,
        longitude=lon,
        incident_type=IncidentType(str(row["incident_type"])),
        summary=str(row["summary"]),
        urgency_suggestion=UrgencyLevel(str(row["urgency_suggestion"])),
        verification_status=VerificationStatus(str(row["verification_status"])),
        status=WorkflowStatus(str(row["status"])),
    )


def row_to_incident_detail(
    *,
    row: sqlite3.Row,
    evidence_rows: Sequence[sqlite3.Row],
    verification_rows: Sequence[sqlite3.Row],
    action_rows: Sequence[sqlite3.Row],
    revision_rows: Sequence[sqlite3.Row],
) -> IncidentDetailResponse:
    """Hydrate a full IncidentDetailResponse from an incident row and child rows."""
    analysis = IncidentAnalysis.model_validate_json(str(row["analysis_json"]))
    return IncidentDetailResponse(
        id=str(row["id"]),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
        raw_text=str(row["raw_text"]),
        location_text=row["location_text"],
        status=WorkflowStatus(str(row["status"])),
        analysis=analysis,
        evidence=[row_to_evidence(ev) for ev in evidence_rows],
        verification_sources=[row_to_verification_source(vs) for vs in verification_rows],
        action_items=[row_to_action_item(ai) for ai in action_rows],
        revisions=[row_to_revision(rev) for rev in revision_rows],
    )
