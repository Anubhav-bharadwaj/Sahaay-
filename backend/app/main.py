"""SAHAAY AI FastAPI application entrypoint."""

import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from app.db.repository import get_repository
from app.routes.incidents import router as incidents_router
from app.routes.system import router as system_router

# Load backend/.env if present (never override already-set process env vars)
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env", override=False)
get_repository()


def get_allowed_origins() -> list[str]:
    """Return allowed CORS origins from FRONTEND_ORIGIN (narrowly configured)."""
    raw_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000").strip()
    base_origins = (
        [
            origin.strip().rstrip("/")
            for origin in raw_origin.split(",")
            if origin.strip().rstrip("/")
        ]
        if raw_origin
        else ["http://localhost:3000"]
    )
    expanded: list[str] = []
    for origin in base_origins:
        if origin not in expanded:
            expanded.append(origin)
        # Allow matching loopback alias in local dev (localhost <-> 127.0.0.1)
        if origin.startswith("http://localhost:"):
            loopback = origin.replace("http://localhost:", "http://127.0.0.1:", 1)
            if loopback not in expanded:
                expanded.append(loopback)
        elif origin.startswith("http://127.0.0.1:"):
            loopback = origin.replace("http://127.0.0.1:", "http://localhost:", 1)
            if loopback not in expanded:
                expanded.append(loopback)
    return expanded


app = FastAPI(
    title="SAHAAY AI API",
    description="Civic incident-intelligence prototype backend.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    """Attach baseline defensive HTTP security headers."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.exception_handler(Exception)
async def safe_unhandled_exception_handler(
    request: Request, exc: Exception
) -> JSONResponse:
    """Never leak internal tracebacks or environment details to API clients."""
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please retry."},
    )


app.include_router(incidents_router)
app.include_router(system_router)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Deployment health check."""
    return {"status": "ok"}
