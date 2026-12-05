"""SQLite schema DDL and coordinate-column migrations for SAHAAY AI."""

from __future__ import annotations

import json
import sqlite3

INCIDENTS_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    raw_text TEXT NOT NULL,
    location_text TEXT,
    latitude REAL,
    longitude REAL,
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

CREATE INDEX IF NOT EXISTS idx_incidents_status_urgency
    ON incidents (status, urgency_suggestion);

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


def extract_coords_from_json(raw_json: str) -> tuple[float | None, float | None]:
    """Safely parse latitude/longitude from serialized IncidentAnalysis JSON."""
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


def ensure_coordinate_columns(conn: sqlite3.Connection) -> None:
    """Add and backfill latitude/longitude columns for pre-existing SQLite databases."""
    cols = {
        str(row["name"])
        for row in conn.execute("PRAGMA table_info(incidents)").fetchall()
    }
    added = False
    if "latitude" not in cols:
        conn.execute("ALTER TABLE incidents ADD COLUMN latitude REAL;")
        added = True
    if "longitude" not in cols:
        conn.execute("ALTER TABLE incidents ADD COLUMN longitude REAL;")
        added = True
    if added:
        rows = conn.execute("SELECT id, analysis_json FROM incidents").fetchall()
        for row in rows:
            lat, lon = extract_coords_from_json(str(row["analysis_json"]))
            if lat is not None and lon is not None:
                conn.execute(
                    "UPDATE incidents SET latitude = ?, longitude = ? WHERE id = ?",
                    (lat, lon, str(row["id"])),
                )
