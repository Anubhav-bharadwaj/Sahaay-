# SAHAAY AI

> **From scattered reports to coordinated action.**

SAHAAY AI is a Gemini-powered civic incident-intelligence prototype built for PromptWars. It bridges human intent and structured coordination by turning messy, plain-language incident descriptions (and optional photos) into schema-validated reports that clearly separate **what was reported**, **what AI inferred**, **what was externally checked**, **what remains unknown**, and **what safe next steps** may be appropriate.

> **Safety & Privacy Disclaimer:** SAHAAY AI is an informational prototype. It does not dispatch responders, contact authorities, diagnose medical conditions, prescribe treatment, or replace emergency services. For immediate danger in India, dial **112** (or your local emergency number). Uploaded images are analyzed in memory and are not permanently retained on disk; do not enter sensitive personal details unnecessarily.

---

## Core Capabilities Implemented

- **Landing Experience (`/`):** Dark Command overview with live backend status badge (`LIVE`), interactive 4-stage `"How it works"` pipeline inspector, interactive Before & After provenance trace comparison, 6-module Feature Showcase, and one-click sample scenario launchers (`?sample=flood`, `?sample=branch`).
- **Plain-Language Intake & Live Pipeline Visualizer (`/report`):** Multiline `"What happened?"` form, optional locality/landmark input with privacy warning, drag-and-drop optional photo upload (JPEG/PNG/WebP up to 5 MB), client + server validation, duplicate-submit protection, and an animated 5-stage AI analysis visualizer while awaiting `/api/incidents/analyze`.
- **Server-Side Gemini Extraction + Pydantic Validation (`POST /api/incidents/analyze`):** Uses `google-genai` offloaded cleanly via `run_in_threadpool` with constrained JSON output, Markdown-fence stripping, strict Pydantic enums/bounds (`IncidentAnalysis`), prompt-injection fencing (`UNTRUSTED DATA`), and post-parse safety invariants (`location.confirmed=false`, `is_official_classification=false`, `requires_human_action=true`).
- **Structured Incident Dossier (`/incidents/[id]`):** Separates summary, AI priority suggestion (with rationale), reported facts, AI interpretations (with confidence), external weather/location context, missing-information gaps, persistent interactive action checklist (`PATCH /api/incidents/{id}/actions/{action_id}`), follow-up update revisions (`POST /api/incidents/{id}/followup`), workflow status (`PATCH /api/incidents/{id}/status`), Markdown export, and nearby Overpass directory (`GET /api/incidents/{id}/nearby`).
- **Real-Only Geocoded Incident Map (`/map`):** Interactive Leaflet/OpenStreetMap view that strictly plots incidents with resolved coordinates (`PLOTTED`) while isolating vague/unresolved localities into an `Unconfirmed / Unmapped` queue with direct refinement links — never inventing map pins.
- **Multi-Incident Situation Brief (`/brief`):** Synthesizes 2–10 saved incident reports (`POST /api/incidents/brief`) into a structured, Markdown-exportable coordinator brief.
- **Incident History & Filtering (`/incidents`):** SQLite persistence (`backend/data/sahaay.db`, WAL mode) with stored metrics (`total_reports`, `high_priority_suggestions`, `awaiting_review`), search/category/urgency/verification/status filters, and bulk brief selection.
- **Honest Weather & Nearby Facilities Context (`ContextService`):** Queries OpenWeatherMap Geocoding + Weather API **only** when `WEATHER_API_KEY` is configured and the locality is specific; otherwise preserves `"Not checked"` or `"Unavailable"`. Queries OpenStreetMap Overpass API for real hospitals, clinics, police, and fire stations around resolved coordinates.
- **System Readiness View (`/system` & `GET /api/system/status`):** Displays non-secret configuration readiness for Gemini, Weather API, and SQLite persistence.

### Intentionally Out of Scope
- Audio upload / voice transcription (no dead audio controls rendered).
- User authentication / RBAC and real emergency dispatch or automated SMS/call alerts.

---

## Security, Efficiency & Accessibility Highlights

- **Security:** API keys (`GEMINI_API_KEY`, `WEATHER_API_KEY`) live strictly server-side; untrusted user text and image descriptions are fenced inside `UNTRUSTED DATA` blocks; post-parse safety invariants block prompt-injection attempts from forging verified/official fields; upload validation checks extension, MIME type, 5 MB cap, and image magic bytes in memory with sanitized filenames; FastAPI enforces narrow CORS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and safe HTTP(S) external link checks in UI.
- **Efficiency:** Blocking Gemini and OpenWeatherMap HTTP calls are offloaded with `run_in_threadpool` so the FastAPI event loop stays responsive; SQLite uses WAL journal mode, `busy_timeout = 5000`, indexed timestamps (`idx_incidents_created_at`), and explicit connection closing; external HTTP calls have strict timeouts (`5–6s`, `25s` Gemini timeout).
- **Accessibility:** Keyboard `"Skip to main content"` link, semantic landmarks (`header`, `main`, `section`, `footer`), `role="status"` / `aria-live="polite"` live regions, visible focus rings, `prefers-reduced-motion` support, icon+text status badges, and WCAG AA contrast.

---

## Architecture & Repository Structure

`Browser -> Next.js UI (frontend/) -> FastAPI API (backend/) -> Input/Upload Validation -> Gemini API (google-genai) -> Pydantic Validation -> Optional Weather/OSM Context -> SQLite (WAL) -> Structured UI`

```text
PromptWars_UDTech/
├── frontend/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx                  # Global shell, skip link, 112 disclaimer, nav & footer
│   │   ├── page.tsx                    # Landing page (Hero, How It Works, Before/After, Showcase)
│   │   ├── report/page.tsx             # Report submission route (?sample=flood|branch)
│   │   ├── incidents/
│   │   │   ├── page.tsx                # Incident history, filters & stored metrics dashboard
│   │   │   └── [id]/page.tsx           # Structured dossier, follow-up, nearby & checklist
│   │   ├── map/page.tsx                # Real-coordinates-only Leaflet explorer
│   │   ├── brief/page.tsx              # Multi-incident coordinator situation brief
│   │   └── system/page.tsx             # Integration & persistence readiness status
│   ├── components/
│   │   ├── action-checklist.tsx
│   │   ├── analysis-pipeline-visualizer.tsx
│   │   ├── api-health-badge.tsx
│   │   ├── followup-panel.tsx
│   │   ├── incident-detail-view.tsx
│   │   ├── incident-map-explorer.tsx
│   │   ├── incident-summary.tsx
│   │   ├── incidents-dashboard.tsx
│   │   ├── landing-before-after.tsx
│   │   ├── landing-how-it-works.tsx
│   │   ├── leaflet-map-inner.tsx
│   │   ├── leaflet-map.tsx
│   │   ├── location-match-control.tsx
│   │   ├── nearby-facilities-panel.tsx
│   │   ├── report-form.tsx
│   │   ├── situation-brief-builder.tsx
│   │   ├── status-badge.tsx
│   │   ├── system-status-view.tsx
│   │   └── workflow-status-control.tsx
│   ├── lib/
│   │   ├── api.ts
│   │   ├── samples.ts
│   │   └── types.ts
│   ├── tests/
│   │   └── frontend.test.mts            # Node native unit & security-hygiene tests
│   ├── .env.example
│   ├── next.config.ts
│   ├── package.json
│   ├── postcss.config.mjs
│   └── tsconfig.json
├── backend/
│   ├── app/
│   │   ├── db/repository.py            # SQLite schema (WAL) & CRUD repository
│   │   ├── routes/
│   │   │   ├── incidents.py            # /api/incidents/* endpoints
│   │   │   └── system.py               # /api/system/status endpoint
│   │   ├── schemas/incident.py         # Strict Pydantic models & enums
│   │   ├── services/
│   │   │   ├── context_service.py      # OpenWeatherMap + Overpass & vague-location guard
│   │   │   └── gemini_service.py       # Server-side Gemini extraction & safety invariants
│   │   └── main.py                     # FastAPI app, narrow CORS, security headers, /health
│   ├── tests/
│   │   ├── test_context_service.py
│   │   ├── test_extensions.py
│   │   ├── test_hardening.py
│   │   ├── test_health.py
│   │   ├── test_incidents_analyze.py
│   │   ├── test_incidents_image.py
│   │   └── test_incidents_persistence.py
│   ├── .env.example
│   ├── Dockerfile
│   ├── Procfile
│   └── requirements.txt
├── render.yaml
├── .gitignore
└── README.md
```

---

## Environment Variables

Never commit real secret values. Copy `.env.example` to `.env` (backend) and `.env.local` (frontend).

### Backend (`backend/.env.example`)
- `GEMINI_API_KEY` — Server-side Google Gemini API key (**required for live AI analysis**)
- `GEMINI_MODEL` — Gemini model ID (default: `gemini-2.5-flash`)
- `DATABASE_URL` — Optional SQLite path (`sqlite:///...`); defaults to `backend/data/sahaay.db`
- `WEATHER_API_KEY` — Optional OpenWeatherMap API key for real weather & geocoding lookup
- `FRONTEND_ORIGIN` — Allowed CORS origin(s) for the deployed frontend (default: `http://localhost:3000`)

### Frontend (`frontend/.env.example`)
- `NEXT_PUBLIC_API_BASE_URL` — Public backend API base URL (default: `http://localhost:8000`)

---

## Local Setup & Verification Commands

### Backend
```powershell
cd backend
uv venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Run all 34 backend tests:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend
```powershell
cd frontend
npm install
npm test
npm run typecheck
npm run build
npm run dev
```

---

## Deployment Notes

- **Frontend (Vercel):** Set Root Directory to `frontend`, Framework Preset `Next.js`, and configure `NEXT_PUBLIC_API_BASE_URL` to your deployed backend URL.
- **Backend (Render / Railway / Docker):** Use [render.yaml](render.yaml), [backend/Procfile](backend/Procfile), or [backend/Dockerfile](backend/Dockerfile). Configure `GEMINI_API_KEY`, `GEMINI_MODEL`, `FRONTEND_ORIGIN`, and optional `WEATHER_API_KEY`.
- **Known Limitations:** Default SQLite persistence resets on ephemeral container hosts unless backed by a persistent disk volume or external database; uploaded images are analyzed in RAM and not retained on disk.
