<div align="center">

#  SAHAAY AI

### From scattered reports to coordinated action.

A Gemini-powered **civic incident-intelligence** prototype that turns messy, plain-language reports (and optional photos) into structured, schema-validated dossiers, with a clear line between *what was reported*, *what AI inferred*, *what was externally checked*, and *what is still unknown*.

![Next.js](https://img.shields.io/badge/Next.js_15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python_3.13-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite_WAL-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

</div>

> [!WARNING]
> **Safety & privacy disclaimer.** SAHAAY AI is an informational prototype. It does **not** dispatch responders, contact authorities, diagnose medical conditions, prescribe treatment, or replace emergency services. In immediate danger in India, dial **112** (or your local emergency number). Uploaded images are analyzed in memory and never written to disk. Avoid entering sensitive personal details.

---

## 📑 Table of Contents

- [Why SAHAAY AI?](#-why-sahaay-ai)
- [Features](#-features)
- [How It Works](#-how-it-works)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [API Reference](#-api-reference)
- [Data Model](#-data-model)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Security, Efficiency & Accessibility](#-security-efficiency--accessibility)
- [Scope & Known Limitations](#-scope--known-limitations)

---

## 💡 Why SAHAAY AI?

During floods, road accidents, fires, or infrastructure failures, information arrives as scattered, unstructured messages. Coordinators then have to separate fact from guesswork by hand.

SAHAAY AI structures that input *honestly*:

| Layer | Meaning |
|---|---|
| 🗣️ **Reported** | Facts the person explicitly stated |
| 🤖 **Inferred** | Cautious AI interpretations, each with a confidence level |
| ✅ **Externally checked** | Only what a real external source (weather, geocoding) confirmed |
| ❓ **Unknown** | Missing information flagged as follow-up questions |
| 🧭 **Next steps** | Concise, non-destructive, safety-oriented suggestions |

The AI is never allowed to mark something as *verified*, *official*, or *confirmed* on its own (see [Security](#-security-efficiency--accessibility)).

---

## ✨ Features

| Route | What it does |
|---|---|
| **`/`** Landing | Live backend status badge, an interactive 4-stage "How it works" inspector, a Before/After provenance comparison, a 6-module feature showcase, and one-click samples (`?sample=flood`, `?sample=branch`) |
| **`/report`** Intake | Multiline "What happened?" form, optional locality field, optional drag-and-drop photo (JPEG/PNG/WebP, ≤ 5 MB), client and server validation, duplicate-submit protection, and an animated 5-stage analysis visualizer |
| **`/incidents/[id]`** Dossier | Summary, AI priority suggestion with rationale, reported facts, AI interpretations with confidence, weather/location context, missing-info gaps, persistent action checklist, follow-up revisions, workflow status, Markdown export, and nearby facilities |
| **`/incidents`** History | Stored metrics (`total_reports`, `high_priority_suggestions`, `awaiting_review`), search, filters (category, urgency, verification, status), and bulk selection for briefs |
| **`/map`** Map | Leaflet/OpenStreetMap view that plots **only incidents with resolved coordinates**; vague localities go to an *Unconfirmed / Unmapped* queue with refinement links. No invented pins |
| **`/brief`** Situation brief | Synthesizes 2–10 saved incidents into a structured, Markdown-exportable coordinator brief |
| **`/system`** Readiness | Non-secret readiness view for Gemini, the Weather API, and SQLite persistence |

**Honest context enrichment.** OpenWeatherMap is queried *only* when `WEATHER_API_KEY` is set and the locality is specific. Otherwise the UI shows `Not checked` or `Unavailable`. Nearby hospitals, clinics, police, and fire stations come from the OpenStreetMap **Overpass API**.

---

## 🔄 How It Works

```mermaid
flowchart LR
    A[Browser<br/>Next.js UI] -->|multipart form| B[FastAPI<br/>/api/incidents/analyze]
    B --> C[Input & upload<br/>validation]
    C --> D[Gemini<br/>google-genai]
    D --> E[Pydantic schema<br/>validation + safety invariants]
    E --> F[Optional context<br/>Weather + Overpass]
    F --> G[(SQLite<br/>WAL)]
    G --> H[Structured<br/>dossier UI]
```

1. **Validate.** Text length bounds, optional location, and image extension, MIME type, size cap, and magic bytes (checked in memory).
2. **Extract.** Gemini returns constrained JSON from fenced, *untrusted* user data. The call runs through `run_in_threadpool` with a 25 s timeout.
3. **Enforce.** Pydantic enums and bounds validate the output. Post-parse invariants force `location.confirmed=false`, `is_official_classification=false`, and `requires_human_action=true`.
4. **Enrich.** Weather and geocoding are looked up only for specific localities and only when a key is configured.
5. **Persist and present.** The incident is stored in SQLite and rendered as a dossier with evidence, revisions, and action items.

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Leaflet, lucide-react |
| **Backend** | FastAPI, Uvicorn, Pydantic v2, pydantic-settings, python-multipart, httpx |
| **AI** | Google Gemini via `google-genai` (default model `gemini-2.5-flash`) |
| **Data** | SQLite in WAL mode with a repository layer |
| **External context** | OpenWeatherMap (geocoding and weather), OpenStreetMap Overpass |
| **Testing** | pytest (backend), Node's native test runner (frontend) |
| **Deploy** | Vercel (frontend), Render / Railway / Docker (backend) |

---

## 🗂️ Project Structure

```text
Sahaay-/
├── frontend/
│   ├── app/
│   │   ├── layout.tsx                 # Shell: skip link, 112 disclaimer, nav, footer
│   │   ├── page.tsx                   # Landing page
│   │   ├── report/page.tsx            # Report submission (?sample=flood|branch)
│   │   ├── incidents/
│   │   │   ├── page.tsx               # History, filters, metrics
│   │   │   └── [id]/page.tsx          # Dossier, follow-up, nearby, checklist
│   │   ├── map/page.tsx               # Real-coordinates-only map explorer
│   │   ├── brief/page.tsx             # Multi-incident situation brief
│   │   └── system/page.tsx            # Integration readiness
│   ├── components/                    # 20 modular UI components (forms, dropzone, map, checklist, ...)
│   ├── lib/
│   │   ├── api.ts                     # Typed API client with shared requestJson helper
│   │   ├── comparison-data.ts         # Before/After comparison fixtures
│   │   ├── samples.ts                 # Sample scenarios
│   │   └── types.ts                   # Shared TypeScript types
│   ├── tests/frontend.test.ts         # Unit + security-hygiene tests
│   └── .env.example
├── backend/
│   ├── app/
│   │   ├── main.py                    # App, CORS, security headers, /health
│   │   ├── routes/
│   │   │   ├── incidents.py           # /api/incidents/*
│   │   │   └── system.py              # /api/system/status
│   │   ├── schemas/incident.py        # Strict Pydantic models & enums
│   │   ├── services/
│   │   │   ├── gemini_service.py      # Constrained JSON extraction + safety invariants
│   │   │   ├── context_service.py     # Pooled HTTP + TTL cache + weather + Overpass/Photon
│   │   │   ├── geo_utils.py           # Vague-location guard, haversine, TTL cache
│   │   │   └── upload_validation.py   # In-memory image MIME/magic-byte validation
│   │   └── db/
│   │       ├── schema.py              # SQLite DDL & coordinate-column migration
│   │       ├── mappers.py             # SQLite row-to-Pydantic hydrators
│   │       └── repository.py          # SQLite WAL CRUD & single-connection updates
│   ├── tests/                         # 7 pytest modules
│   ├── Dockerfile · Procfile · requirements.txt · .env.example
├── render.yaml                        # Render blueprint for the backend
└── README.md
```

---

## 🔌 API Reference

Interactive docs are available at `http://localhost:8000/docs` when the backend is running.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Deployment health check |
| `GET` | `/api/system/status` | Non-secret integration readiness |
| `POST` | `/api/incidents/analyze` | Analyze a report (multipart: `text`, `location_text`, `image`) and persist it |
| `GET` | `/api/incidents` | List incidents with metrics and filters |
| `GET` | `/api/incidents/{id}` | Full incident dossier |
| `POST` | `/api/incidents/{id}/followup` | Add a follow-up update (creates a revision) |
| `PATCH` | `/api/incidents/{id}/status` | Update workflow status |
| `PATCH` | `/api/incidents/{id}/actions/{action_id}` | Toggle an action checklist item |
| `PATCH` | `/api/incidents/{id}/location` | Update or confirm location |
| `GET` | `/api/incidents/{id}/nearby` | Nearby hospitals, clinics, police, fire stations |
| `POST` | `/api/incidents/brief` | Generate a situation brief from 2–10 incidents |

---

## 🧱 Data Model

Key enums defined in `backend/app/schemas/incident.py`:

| Enum | Values |
|---|---|
| `IncidentType` | `flood` · `road_accident` · `fire` · `medical_concern` · `infrastructure` · `other` · `unknown` |
| `UrgencyLevel` | `high` · `medium` · `low` · `unknown` |
| `ConfidenceLevel` | `high` · `medium` · `low` |
| `VerificationStatus` | `not_checked` · `externally_checked` · `unavailable` |
| `WorkflowStatus` | `new` · `under_review` · `action_noted` · `resolved` |

---

## 🚀 Getting Started

### Prerequisites
- Python 3.13+ and Node.js 20+
- A [Google Gemini API key](https://aistudio.google.com/) (required for live analysis)
- *(Optional)* an [OpenWeatherMap](https://openweathermap.org/api) key

### 1. Clone
```bash
git clone https://github.com/Anubhav-bharadwaj/Sahaay-.git
cd Sahaay-
```

### 2. Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .\.venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # then add your GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open **http://localhost:3000**. Then try the samples at `/report?sample=flood` or `/report?sample=branch`.

---

## 🔐 Environment Variables

> Never commit real secrets. `.env` and `.env.local` are git-ignored.

**Backend** (`backend/.env`)

| Variable | Required | Description |
|---|:---:|---|
| `GEMINI_API_KEY` | ✅ | Server-side Gemini key |
| `GEMINI_MODEL` | ➖ | Model ID (default `gemini-2.5-flash`) |
| `DATABASE_URL` | ➖ | SQLite path (`sqlite:///...`); defaults to `backend/data/sahaay.db` |
| `WEATHER_API_KEY` | ➖ | Enables real weather and geocoding lookups |
| `FRONTEND_ORIGIN` | ➖ | Allowed CORS origin(s) (default `http://localhost:3000`) |

**Frontend** (`frontend/.env.local`)

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Backend base URL (default `http://localhost:8000`) |

---

## 🧪 Testing

```bash
# Backend: analyze, image upload, persistence, hardening, context service, health
cd backend && python -m pytest -v

# Frontend: unit + security-hygiene tests, ESLint, type-check, production build
cd frontend
npm test
npm run lint
npm run typecheck
npm run build
```

---

## ☁️ Deployment

| Target | Setup |
|---|---|
| **Frontend → Vercel** | Root Directory `frontend`, preset *Next.js*, set `NEXT_PUBLIC_API_BASE_URL` to the deployed backend |
| **Backend → Render** | Use [`render.yaml`](render.yaml) (health check `/health`); set `GEMINI_API_KEY`, `FRONTEND_ORIGIN`, and optionally `WEATHER_API_KEY` and `DATABASE_URL` |
| **Backend → Docker / Railway** | Use [`backend/Dockerfile`](backend/Dockerfile) (Python 3.13-slim) or [`backend/Procfile`](backend/Procfile) |

---

## 🛡️ Security, Efficiency & Accessibility

**Security**
- API keys stay server-side; the browser never sees them.
- User text and image-derived content are fenced as `UNTRUSTED DATA`, and post-parse invariants block prompt-injection attempts from forging verified or official fields.
- Upload checks cover extension, MIME type, 5 MB cap, magic bytes, and sanitized filenames.
- Narrow CORS (`GET/POST/PATCH/OPTIONS`, no credentials), plus `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`.
- A global exception handler never leaks tracebacks.

**Efficiency**
- Blocking Gemini and weather calls are offloaded with `run_in_threadpool`, and default service clients are cached and reused across requests.
- `ContextService` reuses a connection-pooled `httpx.Client`, runs Photon OSM fallback queries concurrently via `ThreadPoolExecutor`, and caches weather/facility lookups with bounded LRU+TTL caches.
- SQLite runs in WAL mode (`synchronous = NORMAL`, 8 MB cache, `busy_timeout = 5000`) with indexed `(created_at)` and `(status, urgency_suggestion)` plus dedicated `latitude`/`longitude` columns to avoid per-row JSON parsing on list queries.
- Strict timeouts: 5 s weather/Photon, 6 s Overpass, 25 s Gemini.

**Accessibility**
- Skip-to-content link and semantic landmarks.
- `role="status"` / `aria-live="polite"` regions and visible focus rings.
- `prefers-reduced-motion` support and icon-plus-text status badges.

---

## 📌 Scope & Known Limitations

**Intentionally out of scope:** audio and voice input, authentication / RBAC, and real emergency dispatch or automated SMS/call alerts.

**Known limitations:**
- SQLite resets on ephemeral container hosts unless a persistent disk or external database is attached.
- Uploaded images are analyzed in RAM only and are not retained.
- AI output is a suggestion, and a human must always review it before any action.

---

