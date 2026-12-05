"""Pydantic schemas for SAHAAY AI incident analysis, persistence, and API contracts."""

from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class IncidentType(str, Enum):
    flood = "flood"
    road_accident = "road_accident"
    fire = "fire"
    medical_concern = "medical_concern"
    infrastructure = "infrastructure"
    other = "other"
    unknown = "unknown"


class ConfidenceLevel(str, Enum):
    high = "high"
    medium = "medium"
    low = "low"


class UrgencyLevel(str, Enum):
    high = "high"
    medium = "medium"
    low = "low"
    unknown = "unknown"


class VerificationStatus(str, Enum):
    not_checked = "not_checked"
    externally_checked = "externally_checked"
    unavailable = "unavailable"


class WorkflowStatus(str, Enum):
    new = "new"
    under_review = "under_review"
    action_noted = "action_noted"
    resolved = "resolved"


class ReportedFact(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fact: str = Field(..., min_length=1, max_length=500)
    source: Literal["user_report"] = "user_report"


class InferredObservation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    observation: str = Field(..., min_length=1, max_length=500)
    confidence: ConfidenceLevel = ConfidenceLevel.low


class LocationInfo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reported_text: str | None = Field(default=None, max_length=300)
    confirmed: bool = False
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)


class PeopleAffected(BaseModel):
    model_config = ConfigDict(extra="forbid")

    count: int | None = Field(default=None, ge=0, le=1_000_000)
    vulnerable_groups_reported: list[str] = Field(default_factory=list, max_length=20)


class UrgencyInfo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    suggestion: UrgencyLevel = UrgencyLevel.unknown
    rationale: str = Field(..., min_length=1, max_length=500)
    is_official_classification: bool = False


class RecommendedNextStep(BaseModel):
    model_config = ConfigDict(extra="forbid")

    step: str = Field(..., min_length=1, max_length=500)
    requires_human_action: bool = True


DEFAULT_SAFETY_NOTICE = (
    "This is an AI-generated organizational aid, not professional emergency advice."
)


class IncidentAnalysis(BaseModel):
    model_config = ConfigDict(extra="forbid")

    incident_type: IncidentType = IncidentType.unknown
    summary: str = Field(..., min_length=1, max_length=1000)
    reported_facts: list[ReportedFact] = Field(default_factory=list, max_length=30)
    inferred_observations: list[InferredObservation] = Field(
        default_factory=list, max_length=30
    )
    location: LocationInfo = Field(default_factory=LocationInfo)
    people_affected: PeopleAffected = Field(default_factory=PeopleAffected)
    urgency: UrgencyInfo
    missing_information: list[str] = Field(default_factory=list, max_length=30)
    recommended_next_steps: list[RecommendedNextStep] = Field(
        default_factory=list, max_length=20
    )
    verification_status: VerificationStatus = VerificationStatus.not_checked
    safety_notice: str = Field(default=DEFAULT_SAFETY_NOTICE, min_length=1, max_length=500)


class EvidenceRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    incident_id: str
    file_name: str
    mime_type: str
    storage_path: str
    created_at: str


class VerificationSourceRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    incident_id: str
    provider: str
    source_url: str | None = None
    retrieved_at: str
    result_summary: str
    status: VerificationStatus


class ActionItemRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    incident_id: str
    description: str
    status: str
    requires_human_action: bool = True
    created_at: str
    updated_at: str


class IncidentRevisionRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    incident_id: str
    version: int = Field(..., ge=1)
    followup_text: str | None = None
    summary: str
    created_at: str


class AnalyzeIncidentResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str | None = None
    created_at: str | None = None
    status: WorkflowStatus = WorkflowStatus.new
    analysis: IncidentAnalysis


class IncidentSummaryItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    created_at: str
    location_text: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    incident_type: IncidentType
    summary: str
    urgency_suggestion: UrgencyLevel
    verification_status: VerificationStatus
    status: WorkflowStatus


class IncidentMetrics(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total_reports: int = Field(default=0, ge=0)
    high_priority_suggestions: int = Field(default=0, ge=0)
    awaiting_review: int = Field(default=0, ge=0)


class IncidentListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[IncidentSummaryItem]
    total: int = Field(default=0, ge=0)
    limit: int = Field(default=20, ge=1)
    offset: int = Field(default=0, ge=0)
    metrics: IncidentMetrics


class IncidentDetailResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    created_at: str
    updated_at: str
    raw_text: str
    location_text: str | None = None
    status: WorkflowStatus
    analysis: IncidentAnalysis
    evidence: list[EvidenceRecord] = Field(default_factory=list)
    verification_sources: list[VerificationSourceRecord] = Field(default_factory=list)
    action_items: list[ActionItemRecord] = Field(default_factory=list)
    revisions: list[IncidentRevisionRecord] = Field(default_factory=list)


class UpdateIncidentStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: WorkflowStatus


class UpdateLocationConfirmationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    location_text: str | None = Field(default=None, max_length=300)
    confirmed: bool = True


class UpdateActionItemRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["pending", "completed"]


class FollowUpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    followup_text: str = Field(..., min_length=3, max_length=2000)
    location_text: str | None = Field(default=None, max_length=300)


class NearbyFacility(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    category: Literal["hospital", "police", "fire_station", "clinic"]
    latitude: float
    longitude: float
    distance_km: float | None = None
    address: str | None = None
    source: Literal["OpenStreetMap (Overpass API)"] = "OpenStreetMap (Overpass API)"


class NearbyFacilitiesResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    incident_id: str
    status: Literal["ok", "no_coordinates", "unavailable"]
    provider: str
    retrieved_at: str
    disclaimer: str
    facilities: list[NearbyFacility] = Field(default_factory=list)


class SituationBriefRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    incident_ids: list[str] = Field(..., min_length=2, max_length=10)


class SituationBriefOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=1, max_length=200)
    area_summary: str = Field(..., min_length=1, max_length=1500)
    overlapping_facts: list[str] = Field(default_factory=list, max_length=25)
    conflicting_or_uncertain_details: list[str] = Field(default_factory=list, max_length=25)
    shared_missing_information: list[str] = Field(default_factory=list, max_length=25)
    recommended_coordinator_steps: list[RecommendedNextStep] = Field(
        default_factory=list, max_length=15
    )
    safety_notice: str = Field(default=DEFAULT_SAFETY_NOTICE, min_length=1, max_length=500)


class SituationBriefResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    incident_count: int = Field(..., ge=2)
    incident_ids: list[str]
    generated_at: str
    brief: SituationBriefOutput


class SystemStatusResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    gemini_configured: bool
    gemini_model: str
    weather_configured: bool
    weather_provider: str
    geocoding_provider: str
    facilities_provider: str
    database_type: str
    image_retention: str
    safety_invariants: list[str]
