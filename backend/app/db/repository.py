"""SQLite persistence repository for SAHAAY AI incidents and metadata."""

from __future__ import annotations

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, Literal

from app.schemas.incident import (
    ActionItemRecord,
    EvidenceRecord,
    IncidentAnalysis,
    IncidentDetailResponse,
    IncidentListResponse,
    IncidentMetrics,
    IncidentRevisionRecord,
    IncidentSummaryItem,
    IncidentType,
    UrgencyLevel,
    VerificationSourceRecord,
    VerificationStatus,
    WorkflowStatus,
)

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "sahaay.db"


def resolve_sqlite_path(database_url: str | None = None) -> Path:
    """Resolve DATABASE_URL to a local SQLite filesystem path."""
    raw = (database_url if database_url is not None else os.getenv("DATABASE_URL", "")).strip()
    if not raw:
        return DEFAULT_DB_PATH
    if raw.startswith("sqlite:///"):
        raw_path = raw[len("sqlite:///") :]
        return Path(raw_path)
    if raw.startswith("sqlite://"):
        raw_path = raw[len("sqlite://") :]
        return Path(raw_path)
    return DEFAULT_DB_PATH


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _extract_coords_from_json(raw_json: str) -> tuple[float | None, float | None]:
    try:
        parsed = json.loads(raw_json)
        loc = parsed.get("location") if isinstance(parsed, dict) else None
        if isinstance(loc, dict):
            lat = loc.get("latitude")
            lon = loc.get("longitude")
            if isinstance(lat, (int, float)) and isinstance(lon, (int, float)):
                return float(lat), float(lon)
    except (json.JSONDecodeError, TypeError, ValueError):
        pass
    return None, None


class IncidentRepository:
    """SQLite repository managing Incident, Evidence, VerificationSource, ActionItem, and Revision records."""

    def __init__(self, db_path: Path | None = None) -> None:
        self._db_path = db_path or resolve_sqlite_path()
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_db()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self._db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_db(self) -> None:
        """Create required tables if they do not already exist."""
        with self._connect() as conn:
            conn.execute("PRAGMA journal_mode = WAL;")
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS incidents (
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
                );

                CREATE INDEX IF NOT EXISTS idx_incidents_created_at
                    ON incidents (created_at DESC);

                CREATE TABLE IF NOT EXISTS evidence (
                    id TEXT PRIMARY KEY,
                    incident_id TEXT NOT NULL,
                    file_name TEXT NOT NULL,
                    mime_type TEXT NOT NULL,
                    storage_path TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (incident_id) REFERENCES incidents (id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS verification_sources (
                    id TEXT PRIMARY KEY,
                    incident_id TEXT NOT NULL,
                    provider TEXT NOT NULL,
                    source_url TEXT,
                    retrieved_at TEXT NOT NULL,
                    result_summary TEXT NOT NULL,
                    status TEXT NOT NULL,
                    FOREIGN KEY (incident_id) REFERENCES incidents (id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS action_items (
                    id TEXT PRIMARY KEY,
                    incident_id TEXT NOT NULL,
                    description TEXT NOT NULL,
                    status TEXT NOT NULL,
                    requires_human_action INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (incident_id) REFERENCES incidents (id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS revisions (
                    id TEXT PRIMARY KEY,
                    incident_id TEXT NOT NULL,
                    version INTEGER NOT NULL,
                    followup_text TEXT,
                    summary TEXT NOT NULL,
                    analysis_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (incident_id) REFERENCES incidents (id) ON DELETE CASCADE
                );
                """
            )

    def create_incident(
        self,
        *,
        raw_text: str,
        location_text: str | None,
        analysis: IncidentAnalysis,
        evidence_metadata: tuple[str, str, str] | None = None,
        verification_metadata: tuple[str, str | None, str, str, VerificationStatus] | None = None,
    ) -> IncidentDetailResponse:
        """Persist a validated incident report, optional metadata, action items, and v1 revision."""
        incident_id = str(uuid.uuid4())
        now = _utc_now_iso()
        stored_location = location_text or analysis.location.reported_text
        analysis_json = analysis.model_dump_json()

        evidence_records: list[EvidenceRecord] = []
        verification_records: list[VerificationSourceRecord] = []
        action_records: list[ActionItemRecord] = []
        revision_records: list[IncidentRevisionRecord] = []

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO incidents (
                    id, created_at, updated_at, raw_text, location_text,
                    incident_type, summary, urgency_suggestion, urgency_rationale,
                    verification_status, status, analysis_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    incident_id,
                    now,
                    now,
                    raw_text,
                    stored_location,
                    analysis.incident_type.value,
                    analysis.summary,
                    analysis.urgency.suggestion.value,
                    analysis.urgency.rationale,
                    analysis.verification_status.value,
                    WorkflowStatus.new.value,
                    analysis_json,
                ),
            )

            rev_id = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO revisions (
                    id, incident_id, version, followup_text, summary, analysis_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (rev_id, incident_id, 1, None, analysis.summary, analysis_json, now),
            )
            revision_records.append(
                IncidentRevisionRecord(
                    id=rev_id,
                    incident_id=incident_id,
                    version=1,
                    followup_text=None,
                    summary=analysis.summary,
                    created_at=now,
                )
            )

            if evidence_metadata is not None:
                file_name, mime_type, storage_path = evidence_metadata
                evidence_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO evidence (
                        id, incident_id, file_name, mime_type, storage_path, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        evidence_id,
                        incident_id,
                        file_name,
                        mime_type,
                        storage_path,
                        now,
                    ),
                )
                evidence_records.append(
                    EvidenceRecord(
                        id=evidence_id,
                        incident_id=incident_id,
                        file_name=file_name,
                        mime_type=mime_type,
                        storage_path=storage_path,
                        created_at=now,
                    )
                )

            if verification_metadata is not None:
                provider, source_url, retrieved_at, result_summary, ver_status = verification_metadata
                ver_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO verification_sources (
                        id, incident_id, provider, source_url,
                        retrieved_at, result_summary, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        ver_id,
                        incident_id,
                        provider,
                        source_url,
                        retrieved_at,
                        result_summary,
                        ver_status.value,
                    ),
                )
                verification_records.append(
                    VerificationSourceRecord(
                        id=ver_id,
                        incident_id=incident_id,
                        provider=provider,
                        source_url=source_url,
                        retrieved_at=retrieved_at,
                        result_summary=result_summary,
                        status=ver_status,
                    )
                )

            for step in analysis.recommended_next_steps:
                action_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO action_items (
                        id, incident_id, description, status,
                        requires_human_action, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        action_id,
                        incident_id,
                        step.step,
                        "pending",
                        1 if step.requires_human_action else 0,
                        now,
                        now,
                    ),
                )
                action_records.append(
                    ActionItemRecord(
                        id=action_id,
                        incident_id=incident_id,
                        description=step.step,
                        status="pending",
                        requires_human_action=step.requires_human_action,
                        created_at=now,
                        updated_at=now,
                    )
                )

        return IncidentDetailResponse(
            id=incident_id,
            created_at=now,
            updated_at=now,
            raw_text=raw_text,
            location_text=stored_location,
            status=WorkflowStatus.new,
            analysis=analysis,
            evidence=evidence_records,
            verification_sources=verification_records,
            action_items=action_records,
            revisions=revision_records,
        )

    def list_incidents(
        self,
        *,
        limit: int = 20,
        offset: int = 0,
        incident_type: IncidentType | None = None,
        urgency: UrgencyLevel | None = None,
        verification_status: VerificationStatus | None = None,
        status: WorkflowStatus | None = None,
        q: str | None = None,
    ) -> IncidentListResponse:
        """Return filtered paginated incidents (newest first) and global stored metrics."""
        where_clauses: list[str] = []
        params: list[object] = []

        if incident_type is not None:
            where_clauses.append("incident_type = ?")
            params.append(incident_type.value)
        if urgency is not None:
            where_clauses.append("urgency_suggestion = ?")
            params.append(urgency.value)
        if verification_status is not None:
            where_clauses.append("verification_status = ?")
            params.append(verification_status.value)
        if status is not None:
            where_clauses.append("status = ?")
            params.append(status.value)
        if q is not None and q.strip():
            needle = f"%{q.strip()}%"
            where_clauses.append(
                "(LOWER(summary) LIKE LOWER(?) OR LOWER(raw_text) LIKE LOWER(?) OR LOWER(COALESCE(location_text, '')) LIKE LOWER(?))"
            )
            params.extend([needle, needle, needle])

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

        with self._connect() as conn:
            metrics_row = conn.execute(
                """
                SELECT
                    COUNT(*) AS total_reports,
                    COALESCE(SUM(CASE WHEN urgency_suggestion = 'high' THEN 1 ELSE 0 END), 0) AS high_priority_suggestions,
                    COALESCE(SUM(CASE WHEN status IN ('new', 'under_review') THEN 1 ELSE 0 END), 0) AS awaiting_review
                FROM incidents
                """
            ).fetchone()

            filtered_count_row = conn.execute(
                f"SELECT COUNT(*) AS filtered_total FROM incidents {where_sql}",
                params,
            ).fetchone()

            rows = conn.execute(
                f"""
                SELECT
                    id, created_at, location_text, incident_type, summary,
                    urgency_suggestion, verification_status, status, analysis_json
                FROM incidents
                {where_sql}
                ORDER BY created_at DESC, rowid DESC
                LIMIT ? OFFSET ?
                """,
                [*params, limit, offset],
            ).fetchall()

        total_reports = int(metrics_row["total_reports"]) if metrics_row else 0
        high_priority = (
            int(metrics_row["high_priority_suggestions"]) if metrics_row else 0
        )
        awaiting_review = int(metrics_row["awaiting_review"]) if metrics_row else 0
        filtered_total = (
            int(filtered_count_row["filtered_total"])
            if filtered_count_row
            else total_reports
        )

        items: list[IncidentSummaryItem] = []
        for row in rows:
            lat, lon = _extract_coords_from_json(str(row["analysis_json"]))
            items.append(
                IncidentSummaryItem(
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
            )

        return IncidentListResponse(
            items=items,
            total=filtered_total,
            limit=limit,
            offset=offset,
            metrics=IncidentMetrics(
                total_reports=total_reports,
                high_priority_suggestions=high_priority,
                awaiting_review=awaiting_review,
            ),
        )

    def get_incident(self, incident_id: str) -> IncidentDetailResponse | None:
        """Fetch a single saved incident with evidence, verification, action items, and revisions."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM incidents WHERE id = ?",
                (incident_id,),
            ).fetchone()
            if row is None:
                return None

            evidence_rows = conn.execute(
                "SELECT * FROM evidence WHERE incident_id = ? ORDER BY created_at ASC",
                (incident_id,),
            ).fetchall()
            verification_rows = conn.execute(
                "SELECT * FROM verification_sources WHERE incident_id = ? ORDER BY retrieved_at ASC",
                (incident_id,),
            ).fetchall()
            action_rows = conn.execute(
                "SELECT * FROM action_items WHERE incident_id = ? ORDER BY rowid ASC",
                (incident_id,),
            ).fetchall()
            revision_rows = conn.execute(
                "SELECT * FROM revisions WHERE incident_id = ? ORDER BY version ASC",
                (incident_id,),
            ).fetchall()

        analysis = IncidentAnalysis.model_validate_json(str(row["analysis_json"]))

        return IncidentDetailResponse(
            id=str(row["id"]),
            created_at=str(row["created_at"]),
            updated_at=str(row["updated_at"]),
            raw_text=str(row["raw_text"]),
            location_text=row["location_text"],
            status=WorkflowStatus(str(row["status"])),
            analysis=analysis,
            evidence=[
                EvidenceRecord(
                    id=str(ev["id"]),
                    incident_id=str(ev["incident_id"]),
                    file_name=str(ev["file_name"]),
                    mime_type=str(ev["mime_type"]),
                    storage_path=str(ev["storage_path"]),
                    created_at=str(ev["created_at"]),
                )
                for ev in evidence_rows
            ],
            verification_sources=[
                VerificationSourceRecord(
                    id=str(vs["id"]),
                    incident_id=str(vs["incident_id"]),
                    provider=str(vs["provider"]),
                    source_url=vs["source_url"],
                    retrieved_at=str(vs["retrieved_at"]),
                    result_summary=str(vs["result_summary"]),
                    status=VerificationStatus(str(vs["status"])),
                )
                for vs in verification_rows
            ],
            action_items=[
                ActionItemRecord(
                    id=str(ai["id"]),
                    incident_id=str(ai["incident_id"]),
                    description=str(ai["description"]),
                    status=str(ai["status"]),
                    requires_human_action=bool(ai["requires_human_action"]),
                    created_at=str(ai["created_at"]),
                    updated_at=str(ai["updated_at"]),
                )
                for ai in action_rows
            ],
            revisions=[
                IncidentRevisionRecord(
                    id=str(rev["id"]),
                    incident_id=str(rev["incident_id"]),
                    version=int(rev["version"]),
                    followup_text=rev["followup_text"],
                    summary=str(rev["summary"]),
                    created_at=str(rev["created_at"]),
                )
                for rev in revision_rows
            ],
        )

    def update_status(
        self,
        incident_id: str,
        new_status: WorkflowStatus,
    ) -> IncidentDetailResponse | None:
        """Update the demo workflow status of a saved incident."""
        now = _utc_now_iso()
        with self._connect() as conn:
            cursor = conn.execute(
                "UPDATE incidents SET status = ?, updated_at = ? WHERE id = ?",
                (new_status.value, now, incident_id),
            )
            if cursor.rowcount == 0:
                return None

        return self.get_incident(incident_id)

    def update_action_item_status(
        self,
        incident_id: str,
        action_id: str,
        new_status: Literal["pending", "completed"],
    ) -> ActionItemRecord | None:
        """Persist completion state of a recommended next-step checklist item."""
        now = _utc_now_iso()
        with self._connect() as conn:
            cursor = conn.execute(
                """
                UPDATE action_items
                SET status = ?, updated_at = ?
                WHERE id = ? AND incident_id = ?
                """,
                (new_status, now, action_id, incident_id),
            )
            if cursor.rowcount == 0:
                return None

            row = conn.execute(
                "SELECT * FROM action_items WHERE id = ? AND incident_id = ?",
                (action_id, incident_id),
            ).fetchone()

        if row is None:
            return None

        return ActionItemRecord(
            id=str(row["id"]),
            incident_id=str(row["incident_id"]),
            description=str(row["description"]),
            status=str(row["status"]),
            requires_human_action=bool(row["requires_human_action"]),
            created_at=str(row["created_at"]),
            updated_at=str(row["updated_at"]),
        )

    def update_location_confirmation(
        self,
        incident_id: str,
        *,
        location_text: str | None,
        confirmed: bool,
        latitude: float | None = None,
        longitude: float | None = None,
        verification_status: VerificationStatus | None = None,
        verification_metadata: tuple[str, str | None, str, str, VerificationStatus] | None = None,
    ) -> IncidentDetailResponse | None:
        """Allow user correction and confirmation of reported/geocoded location."""
        existing = self.get_incident(incident_id)
        if existing is None:
            return None

        cleaned_loc = (
            location_text.strip()
            if location_text is not None and location_text.strip()
            else existing.location_text
        )
        if cleaned_loc is None and confirmed:
            raise ValueError(
                "Cannot confirm an empty location. Please provide a locality, landmark, or address."
            )

        updated_loc_fields: dict[str, object] = {
            "reported_text": cleaned_loc,
            "confirmed": confirmed,
        }
        if latitude is not None and longitude is not None:
            updated_loc_fields["latitude"] = latitude
            updated_loc_fields["longitude"] = longitude

        updated_location = existing.analysis.location.model_copy(update=updated_loc_fields)
        analysis_updates: dict[str, object] = {"location": updated_location}
        if verification_status is not None:
            analysis_updates["verification_status"] = verification_status

        updated_analysis = existing.analysis.model_copy(update=analysis_updates)
        now = _utc_now_iso()

        with self._connect() as conn:
            conn.execute(
                """
                UPDATE incidents
                SET location_text = ?, verification_status = ?, analysis_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    cleaned_loc,
                    updated_analysis.verification_status.value,
                    updated_analysis.model_dump_json(),
                    now,
                    incident_id,
                ),
            )
            if verification_metadata is not None:
                provider, source_url, retrieved_at, result_summary, ver_status = verification_metadata
                conn.execute(
                    """
                    INSERT INTO verification_sources (
                        id, incident_id, provider, source_url,
                        retrieved_at, result_summary, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        incident_id,
                        provider,
                        source_url,
                        retrieved_at,
                        result_summary,
                        ver_status.value,
                    ),
                )

        return self.get_incident(incident_id)

    def apply_followup(
        self,
        incident_id: str,
        *,
        followup_text: str,
        location_text: str | None,
        analysis: IncidentAnalysis,
        verification_metadata: tuple[str, str | None, str, str, VerificationStatus] | None = None,
    ) -> IncidentDetailResponse | None:
        """Update an existing incident with follow-up answers and record a new revision."""
        existing = self.get_incident(incident_id)
        if existing is None:
            return None

        now = _utc_now_iso()
        merged_raw_text = f"{existing.raw_text}\n\n[Follow-up update]: {followup_text.strip()}"
        stored_location = (
            location_text.strip()
            if location_text and location_text.strip()
            else existing.location_text or analysis.location.reported_text
        )
        analysis_json = analysis.model_dump_json()

        with self._connect() as conn:
            conn.execute(
                """
                UPDATE incidents
                SET raw_text = ?, location_text = ?, incident_type = ?, summary = ?,
                    urgency_suggestion = ?, urgency_rationale = ?,
                    verification_status = ?, analysis_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    merged_raw_text,
                    stored_location,
                    analysis.incident_type.value,
                    analysis.summary,
                    analysis.urgency.suggestion.value,
                    analysis.urgency.rationale,
                    analysis.verification_status.value,
                    analysis_json,
                    now,
                    incident_id,
                ),
            )

            max_ver_row = conn.execute(
                "SELECT COALESCE(MAX(version), 0) AS max_ver FROM revisions WHERE incident_id = ?",
                (incident_id,),
            ).fetchone()
            next_version = (int(max_ver_row["max_ver"]) if max_ver_row else 0) + 1
            conn.execute(
                """
                INSERT INTO revisions (
                    id, incident_id, version, followup_text, summary, analysis_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    incident_id,
                    next_version,
                    followup_text.strip(),
                    analysis.summary,
                    analysis_json,
                    now,
                ),
            )

            if verification_metadata is not None:
                provider, source_url, retrieved_at, result_summary, ver_status = verification_metadata
                conn.execute(
                    """
                    INSERT INTO verification_sources (
                        id, incident_id, provider, source_url,
                        retrieved_at, result_summary, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        incident_id,
                        provider,
                        source_url,
                        retrieved_at,
                        result_summary,
                        ver_status.value,
                    ),
                )

            existing_completed = {
                item.description: item.status
                for item in existing.action_items
                if item.status == "completed"
            }
            conn.execute("DELETE FROM action_items WHERE incident_id = ?", (incident_id,))
            for step in analysis.recommended_next_steps:
                step_status = existing_completed.get(step.step, "pending")
                conn.execute(
                    """
                    INSERT INTO action_items (
                        id, incident_id, description, status,
                        requires_human_action, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        incident_id,
                        step.step,
                        step_status,
                        1 if step.requires_human_action else 0,
                        now,
                        now,
                    ),
                )

        return self.get_incident(incident_id)


_default_repository: IncidentRepository | None = None


def get_repository() -> IncidentRepository:
    """FastAPI dependency returning the singleton SQLite IncidentRepository."""
    global _default_repository
    if _default_repository is None:
        _default_repository = IncidentRepository()
    return _default_repository
