export type IncidentType =
  | "flood"
  | "road_accident"
  | "fire"
  | "medical_concern"
  | "infrastructure"
  | "other"
  | "unknown";

export type ConfidenceLevel = "high" | "medium" | "low";

export type UrgencyLevel = "high" | "medium" | "low" | "unknown";

export type VerificationStatus =
  | "not_checked"
  | "externally_checked"
  | "unavailable";

export type WorkflowStatus =
  | "new"
  | "under_review"
  | "action_noted"
  | "resolved";

export interface ReportedFact {
  fact: string;
  source: string;
}

export interface InferredObservation {
  observation: string;
  confidence: ConfidenceLevel;
}

export interface LocationInfo {
  reported_text: string | null;
  confirmed: boolean;
  latitude: number | null;
  longitude: number | null;
}

export interface PeopleAffected {
  count: number | null;
  vulnerable_groups_reported: string[];
}

export interface UrgencyInfo {
  suggestion: UrgencyLevel;
  rationale: string;
  is_official_classification: boolean;
}

export interface RecommendedNextStep {
  step: string;
  requires_human_action: boolean;
}

export interface IncidentAnalysis {
  incident_type: IncidentType;
  summary: string;
  reported_facts: ReportedFact[];
  inferred_observations: InferredObservation[];
  location: LocationInfo;
  people_affected: PeopleAffected;
  urgency: UrgencyInfo;
  missing_information: string[];
  recommended_next_steps: RecommendedNextStep[];
  verification_status: VerificationStatus;
  safety_notice: string;
}

export interface EvidenceRecord {
  id: string;
  incident_id: string;
  file_name: string;
  mime_type: string;
  storage_path: string;
  created_at: string;
}

export interface VerificationSourceRecord {
  id: string;
  incident_id: string;
  provider: string;
  source_url: string | null;
  retrieved_at: string;
  result_summary: string;
  status: VerificationStatus;
}

export interface ActionItemRecord {
  id: string;
  incident_id: string;
  description: string;
  status: "pending" | "completed" | string;
  requires_human_action: boolean;
  created_at: string;
  updated_at: string;
}

export interface IncidentRevisionRecord {
  id: string;
  incident_id: string;
  version: number;
  followup_text: string | null;
  summary: string;
  created_at: string;
}

export interface AnalyzeIncidentResponse {
  id?: string | null;
  created_at?: string | null;
  status?: WorkflowStatus | null;
  analysis: IncidentAnalysis;
}

export interface IncidentSummaryItem {
  id: string;
  created_at: string;
  location_text: string | null;
  latitude?: number | null;
  longitude?: number | null;
  incident_type: IncidentType;
  summary: string;
  urgency_suggestion: UrgencyLevel;
  verification_status: VerificationStatus;
  status: WorkflowStatus;
}

export interface IncidentMetrics {
  total_reports: number;
  high_priority_suggestions: number;
  awaiting_review: number;
}

export interface IncidentListResponse {
  items: IncidentSummaryItem[];
  total: number;
  limit: number;
  offset: number;
  metrics: IncidentMetrics;
}

export interface IncidentDetailResponse {
  id: string;
  created_at: string;
  updated_at: string;
  raw_text: string;
  location_text: string | null;
  status: WorkflowStatus;
  analysis: IncidentAnalysis;
  evidence: EvidenceRecord[];
  verification_sources: VerificationSourceRecord[];
  action_items: ActionItemRecord[];
  revisions: IncidentRevisionRecord[];
}

export interface NearbyFacility {
  name: string;
  category: "hospital" | "police" | "fire_station" | "clinic";
  latitude: number;
  longitude: number;
  distance_km: number | null;
  address: string | null;
  source: string;
}

export interface NearbyFacilitiesResponse {
  incident_id: string;
  status: "ok" | "no_coordinates" | "unavailable";
  provider: string;
  retrieved_at: string;
  disclaimer: string;
  facilities: NearbyFacility[];
}

export interface SituationBriefOutput {
  title: string;
  area_summary: string;
  overlapping_facts: string[];
  conflicting_or_uncertain_details: string[];
  shared_missing_information: string[];
  recommended_coordinator_steps: RecommendedNextStep[];
  safety_notice: string;
}

export interface SituationBriefResponse {
  incident_count: number;
  incident_ids: string[];
  generated_at: string;
  brief: SituationBriefOutput;
}

export interface SystemStatusResponse {
  gemini_configured: boolean;
  gemini_model: string;
  weather_configured: boolean;
  weather_provider: string;
  geocoding_provider: string;
  facilities_provider: string;
  database_type: string;
  image_retention: string;
  safety_invariants: string[];
}

export interface SampleScenario {
  key: "flood" | "branch";
  label: string;
  text: string;
  locationText: string;
}
