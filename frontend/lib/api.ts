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
      if (isRecord(first) && typeof first.msg === "string" && first.msg.trim().length > 0) {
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

async function requestFetch(
  input: string,
  init: RequestInit,
  networkErrorMsg: string
): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiRequestError(networkErrorMsg, { isNetworkError: true });
  }
}

export async function fetchApiHealth(
  signal?: AbortSignal
): Promise<HealthResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/health`,
    { method: "GET", headers: { Accept: "application/json" }, signal },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  if (!response.ok) {
    throw new ApiRequestError(`Health check failed (${response.status})`, {
      status: response.status,
    });
  }

  const data: unknown = await response.json();
  if (!isHealthResponse(data)) {
    throw new ApiRequestError("Unexpected health check response shape.");
  }
  return data;
}

export interface AnalyzeIncidentPayload {
  text: string;
  locationText?: string;
  image?: File | null;
}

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

  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/analyze`,
    {
      method: "POST",
      headers: { Accept: "application/json" },
      body: formData,
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}. Please ensure the API server is running and try again.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Analysis request failed with status ${response.status}.`
      ),
      { status: response.status }
    );
  }

  if (!isAnalyzeIncidentResponse(parsedBody)) {
    throw new ApiRequestError(
      "The backend returned an unexpected response structure."
    );
  }
  return parsedBody;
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

  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents?${params.toString()}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Failed to load incident history (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isIncidentListResponse(parsedBody)) {
    throw new ApiRequestError("Unexpected incident list response structure.");
  }
  return parsedBody;
}

export async function getIncident(
  incidentId: string,
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    const fallback =
      response.status === 404
        ? "Incident report not found."
        : `Failed to load incident (${response.status}).`;
    throw new ApiRequestError(extractErrorMessage(parsedBody, fallback), {
      status: response.status,
    });
  }

  if (!isIncidentDetailResponse(parsedBody)) {
    throw new ApiRequestError("Unexpected incident detail response structure.");
  }
  return parsedBody;
}

export async function updateIncidentStatus(
  incidentId: string,
  status: WorkflowStatus,
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/status`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ status }),
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Failed to update status (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isIncidentDetailResponse(parsedBody)) {
    throw new ApiRequestError("Unexpected incident detail response structure.");
  }
  return parsedBody;
}

export async function updateIncidentLocation(
  incidentId: string,
  payload: { location_text?: string | null; confirmed: boolean },
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/location`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Failed to update location (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isIncidentDetailResponse(parsedBody)) {
    throw new ApiRequestError("Unexpected incident detail response structure.");
  }
  return parsedBody;
}

export async function updateActionItemStatus(
  incidentId: string,
  actionId: string,
  status: "pending" | "completed",
  signal?: AbortSignal
): Promise<ActionItemRecord> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/actions/${encodeURIComponent(actionId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ status }),
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Failed to update checklist item (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isRecord(parsedBody) || typeof parsedBody.id !== "string") {
    throw new ApiRequestError("Unexpected action item response structure.");
  }
  return parsedBody as unknown as ActionItemRecord;
}

export async function submitFollowUp(
  incidentId: string,
  payload: { followup_text: string; location_text?: string },
  signal?: AbortSignal
): Promise<IncidentDetailResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/followup`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Follow-up analysis failed (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isIncidentDetailResponse(parsedBody)) {
    throw new ApiRequestError("Unexpected incident detail response structure.");
  }
  return parsedBody;
}

export async function fetchNearbyFacilities(
  incidentId: string,
  signal?: AbortSignal
): Promise<NearbyFacilitiesResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/nearby`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Failed to query nearby facilities (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isRecord(parsedBody) || !Array.isArray(parsedBody.facilities)) {
    throw new ApiRequestError("Unexpected nearby facilities response structure.");
  }
  return parsedBody as unknown as NearbyFacilitiesResponse;
}

export async function synthesizeSituationBrief(
  incidentIds: string[],
  signal?: AbortSignal
): Promise<SituationBriefResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/incidents/brief`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ incident_ids: incidentIds }),
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Situation brief generation failed (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isRecord(parsedBody) || !isRecord(parsedBody.brief)) {
    throw new ApiRequestError("Unexpected situation brief response structure.");
  }
  return parsedBody as unknown as SituationBriefResponse;
}

export async function fetchSystemStatus(
  signal?: AbortSignal
): Promise<SystemStatusResponse> {
  const response = await requestFetch(
    `${API_BASE_URL}/api/system/status`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    `Could not reach the SAHAAY backend at ${API_BASE_URL}.`
  );

  const parsedBody = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(
        parsedBody,
        `Failed to fetch system status (${response.status}).`
      ),
      { status: response.status }
    );
  }

  if (!isRecord(parsedBody) || typeof parsedBody.gemini_configured !== "boolean") {
    throw new ApiRequestError("Unexpected system status response structure.");
  }
  return parsedBody as unknown as SystemStatusResponse;
}

export function formatIncidentBriefMarkdown(incident: IncidentDetailResponse): string {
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
      ? analysis.inferred_observations.map((o) => `- [${o.confidence}] ${o.observation}`)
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
