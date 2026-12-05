import type {
  ActionItemRecord,
  AnalyzeIncidentResponse,
  IncidentDetailResponse,
  IncidentListResponse,
  IncidentType,
  NearbyFacilitiesResponse,
  SituationBriefResponse,
  SystemStatusResponse,
  UrgencyLevel,
  VerificationStatus,
  WorkflowStatus,
} from "@/lib/types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") ||
  "http://localhost:8000";

export interface HealthResponse {
  status: string;
}

/** Error raised for non-OK API responses, network failures, or invalid response payloads. */
export class ApiRequestError extends Error {
  readonly status: number | null;
  readonly isNetworkError: boolean;

  constructor(
    message: string,
    options?: { status?: number | null; isNetworkError?: boolean }
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = options?.status ?? null;
    this.isNetworkError = options?.isNetworkError ?? false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return isRecord(value) && typeof value.status === "string";
}

function hasIncidentAnalysisShape(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.incident_type === "string" &&
    typeof value.summary === "string" &&
    Array.isArray(value.reported_facts) &&
    Array.isArray(value.inferred_observations) &&
    Array.isArray(value.missing_information) &&
    Array.isArray(value.recommended_next_steps) &&
    typeof value.safety_notice === "string"
  );
}

function isAnalyzeIncidentResponse(
  value: unknown
): value is AnalyzeIncidentResponse {
  return isRecord(value) && hasIncidentAnalysisShape(value.analysis);
}

function isIncidentListResponse(value: unknown): value is IncidentListResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    typeof value.total === "number" &&
    isRecord(value.metrics)
  );
}

function isIncidentDetailResponse(
  value: unknown
): value is IncidentDetailResponse {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.raw_text === "string" &&
    typeof value.status === "string" &&
    hasIncidentAnalysisShape(value.analysis) &&
    Array.isArray(value.evidence) &&
    Array.isArray(value.verification_sources) &&
    Array.isArray(value.action_items)
  );
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (isRecord(body)) {
    if (typeof body.detail === "string" && body.detail.trim().length > 0) {
      return body.detail;
    }
    if (Array.isArray(body.detail) && body.detail.length > 0) {
      const first = body.detail[0];
      if (
        isRecord(first) &&
        typeof first.msg === "string" &&
        first.msg.trim().length > 0
      ) {
        return first.msg;
      }
    }
    if (typeof body.message === "string" && body.message.trim().length > 0) {
      return body.message;
    }
  }
  return fallback;
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

interface RequestJsonOptions<T> {
  path: string;
  init?: RequestInit;
  validate: (body: unknown) => body is T;
  fallbackError: (status: number) => string;
  invalidShapeMessage: string;
  networkErrorMessage?: string;
}

/** Shared fetch, JSON parse, status error mapping, and runtime shape validation helper. */
async function requestJson<T>({
  path,
  init,
  validate,
  fallbackError,
  invalidShapeMessage,
  networkErrorMessage,
}: RequestJsonOptions<T>): Promise<T> {
  const networkMsg =
    networkErrorMessage ?? `Could not reach the SAHAAY backend at ${API_BASE_URL}.`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiRequestError(networkMsg, { isNetworkError: true });
  }

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(parsedBody, fallbackError(response.status)),
      { status: response.status }
    );
  }

  if (!validate(parsedBody)) {
    throw new ApiRequestError(invalidShapeMessage);
  }
  return parsedBody;
}

function jsonRequestInit(
  method: "POST" | "PATCH",
  body: unknown,
  signal?: AbortSignal
): RequestInit {
  return {
    method,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
    signal,
  };
}

/** Probe `/health` to verify backend availability. */
export async function fetchApiHealth(
  signal?: AbortSignal
): Promise<HealthResponse> {
  return requestJson({
    path: "/health",
    init: { method: "GET", headers: { Accept: "application/json" }, signal },
    validate: isHealthResponse,
    fallbackError: (status) => `Health check failed (${status})`,
    invalidShapeMessage: "Unexpected health check response shape.",
  });
}

export interface AnalyzeIncidentPayload {
  text: string;
  locationText?: string;
  image?: File | null;
}

/** Submit plain-language incident text (and optional photo) to Gemini analysis. */
export async function analyzeIncident(
  payload: AnalyzeIncidentPayload,
  signal?: AbortSignal
): Promise<AnalyzeIncidentResponse> {
  const formData = new FormData();
  formData.append("text", payload.text);
  const trimmedLocation = payload.locationText?.trim();
  if (trimmedLocation) {
    formData.append("location_text", trimmedLocation);
  }
  if (payload.image) {
    formData.append("image", payload.image);
  }

  return requestJson({
    path: "/api/incidents/analyze",
    init: {
      method: "POST",
      headers: { Accept: "application/json" },
      body: formData,
      signal,
    },
    validate: isAnalyzeIncidentResponse,
    fallbackError: (status) => `Analysis request failed with status ${status}.`,
    invalidShapeMessage: "The backend returned an unexpected response structure.",
    networkErrorMessage: `Could not reach the SAHAAY backend at ${API_BASE_URL}. Please ensure the API server is running and try again.`,
  });
}

export interface ListIncidentsOptions {
  limit?: number;
  offset?: number;
  incident_type?: IncidentType | "";
  urgency?: UrgencyLevel | "";
  verification_status?: VerificationStatus | "";
  status?: WorkflowStatus | "";
  q?: string;
}

/** Fetch filtered paginated incident summaries and stored KPI totals. */
export async function listIncidents(
  options?: ListIncidentsOptions,
  signal?: AbortSignal
): Promise<IncidentListResponse> {
  const params = new URLSearchParams();
  params.set("limit", String(options?.limit ?? 50));
  params.set("offset", String(options?.offset ?? 0));
  if (options?.incident_type) params.set("incident_type", options.incident_type);
  if (options?.urgency) params.set("urgency", options.urgency);
  if (options?.verification_status) {
    params.set("verification_status", options.verification_status);
  }
  if (options?.status) params.set("status", options.status);
  if (options?.q?.trim()) params.set("q", options.q.trim());

  return requestJson({
    path: `/api/incidents?${params.toString()}`,
    init: {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    validate: isIncidentListResponse,
    fallbackError: (status) => `Failed to load incident history (${status}).`,
    invalidShapeMessage: "Unexpected incident list response structure.",
  });
}

/** Fetch a single incident dossier by ID. */
export async function getIncident(
  incidentId: string,
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  return requestJson({
    path: `/api/incidents/${encodeURIComponent(incidentId)}`,
    init: {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    validate: isIncidentDetailResponse,
    fallbackError: (status) =>
      status === 404
        ? "Incident report not found."
        : `Failed to load incident (${status}).`,
    invalidShapeMessage: "Unexpected incident detail response structure.",
  });
}

/** Update demo workflow status (`new` -> `under_review` -> `action_noted` -> `resolved`). */
export async function updateIncidentStatus(
  incidentId: string,
  status: WorkflowStatus,
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  return requestJson({
    path: `/api/incidents/${encodeURIComponent(incidentId)}/status`,
    init: jsonRequestInit("PATCH", { status }, signal),
    validate: isIncidentDetailResponse,
    fallbackError: (code) => `Failed to update status (${code}).`,
    invalidShapeMessage: "Unexpected incident detail response structure.",
  });
}

/** Refine location text and confirmation flag, triggering external geocoding when specific. */
export async function updateIncidentLocation(
  incidentId: string,
  payload: { location_text?: string | null; confirmed: boolean },
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  return requestJson({
    path: `/api/incidents/${encodeURIComponent(incidentId)}/location`,
    init: jsonRequestInit("PATCH", payload, signal),
    validate: isIncidentDetailResponse,
    fallbackError: (code) => `Failed to update location (${code}).`,
    invalidShapeMessage: "Unexpected incident detail response structure.",
  });
}

/** Toggle completion status of an incident action checklist item. */
export async function updateActionItemStatus(
  incidentId: string,
  actionId: string,
  status: "pending" | "completed",
  signal?: AbortSignal
): Promise<ActionItemRecord> {
  return requestJson({
    path: `/api/incidents/${encodeURIComponent(incidentId)}/actions/${encodeURIComponent(actionId)}`,
    init: jsonRequestInit("PATCH", { status }, signal),
    validate: (body): body is ActionItemRecord =>
      isRecord(body) && typeof body.id === "string",
    fallbackError: (code) => `Failed to update checklist item (${code}).`,
    invalidShapeMessage: "Unexpected action item response structure.",
  });
}

/** Submit follow-up field details to produce a new analysis revision. */
export async function submitFollowUp(
  incidentId: string,
  payload: { followup_text: string; location_text?: string },
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  return requestJson({
    path: `/api/incidents/${encodeURIComponent(incidentId)}/followup`,
    init: jsonRequestInit("POST", payload, signal),
    validate: isIncidentDetailResponse,
    fallbackError: (code) => `Follow-up analysis failed (${code}).`,
    invalidShapeMessage: "Unexpected incident detail response structure.",
  });
}

/** Fetch real nearby OpenStreetMap emergency facilities for a geocoded incident. */
export async function fetchNearbyFacilities(
  incidentId: string,
  signal?: AbortSignal
): Promise<NearbyFacilitiesResponse> {
  return requestJson({
    path: `/api/incidents/${encodeURIComponent(incidentId)}/nearby`,
    init: {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    validate: (body): body is NearbyFacilitiesResponse =>
      isRecord(body) && Array.isArray(body.facilities),
    fallbackError: (code) => `Failed to query nearby facilities (${code}).`,
    invalidShapeMessage: "Unexpected nearby facilities response structure.",
  });
}

/** Synthesize 2–10 saved incidents into a cautious multi-incident coordinator brief. */
export async function synthesizeSituationBrief(
  incidentIds: string[],
  signal?: AbortSignal
): Promise<SituationBriefResponse> {
  return requestJson({
    path: "/api/incidents/brief",
    init: jsonRequestInit("POST", { incident_ids: incidentIds }, signal),
    validate: (body): body is SituationBriefResponse =>
      isRecord(body) && isRecord(body.brief),
    fallbackError: (code) => `Situation brief generation failed (${code}).`,
    invalidShapeMessage: "Unexpected situation brief response structure.",
  });
}

/** Query `/api/system/status` for non-secret integration readiness. */
export async function fetchSystemStatus(
  signal?: AbortSignal
): Promise<SystemStatusResponse> {
  return requestJson({
    path: "/api/system/status",
    init: {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    validate: (body): body is SystemStatusResponse =>
      isRecord(body) && typeof body.gemini_configured === "boolean",
    fallbackError: (code) => `Failed to fetch system status (${code}).`,
    invalidShapeMessage: "Unexpected system status response structure.",
  });
}

/** Format an incident dossier as a copyable Markdown handoff brief. */
export function formatIncidentBriefMarkdown(
  incident: IncidentDetailResponse
): string {
  const { analysis } = incident;
  const lines: string[] = [
    `# SAHAAY AI Incident Handoff Brief (INC-${incident.id.slice(0, 8).toUpperCase()})`,
    `- **Category:** ${analysis.incident_type}`,
    `- **AI Priority Suggestion (not official):** ${analysis.urgency.suggestion} — ${analysis.urgency.rationale}`,
    `- **Location:** ${analysis.location.reported_text || incident.location_text || "Not provided"} (${analysis.location.confirmed ? "Confirmed by user" : "Unconfirmed"})`,
    `- **Verification:** ${analysis.verification_status}`,
    `- **Workflow Status (demo):** ${incident.status}`,
    "",
    `## Summary`,
    analysis.summary,
    "",
    `## Reported Facts (User Input)`,
    ...(analysis.reported_facts.length > 0
      ? analysis.reported_facts.map((f) => `- ${f.fact}`)
      : ["- None extracted"]),
    "",
    `## AI Interpretations (Inferred, Not Verified)`,
    ...(analysis.inferred_observations.length > 0
      ? analysis.inferred_observations.map(
          (o) => `- [${o.confidence}] ${o.observation}`
        )
      : ["- None"]),
    "",
    `## Missing Information`,
    ...(analysis.missing_information.length > 0
      ? analysis.missing_information.map((m) => `- ${m}`)
      : ["- None flagged"]),
    "",
    `## Recommended Next Steps (Requires Human Action)`,
    ...(incident.action_items.length > 0
      ? incident.action_items.map(
          (a) => `- [${a.status === "completed" ? "x" : " "}] ${a.description}`
        )
      : analysis.recommended_next_steps.map((s) => `- [ ] ${s.step}`)),
    "",
    `> ${analysis.safety_notice}`,
  ];
  return lines.join("\n");
}
