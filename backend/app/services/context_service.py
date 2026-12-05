"""External context and weather lookup service for SAHAAY AI."""

from __future__ import annotations

import math
import os
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal, Protocol

import httpx

from app.schemas.incident import NearbyFacility, VerificationStatus

OPENWEATHER_GEO_URL = "https://api.openweathermap.org/geo/1.0/direct"
OPENWEATHER_WEATHER_URL = "https://api.openweathermap.org/data/2.5/weather"
OVERPASS_API_URL = "https://overpass-api.de/api/interpreter"
PHOTON_OSM_URL = "https://photon.komoot.io/api/"
WEATHER_TIMEOUT_SECONDS = 5.0
OVERPASS_TIMEOUT_SECONDS = 6.0
PHOTON_TIMEOUT_SECONDS = 5.0
OSM_REQUEST_HEADERS = {
    "User-Agent": "SAHAAY-AI/0.1 (civic-incident-intelligence)",
    "Accept": "application/json",
}

VAGUE_LOCATION_PATTERNS = (
    r"\bunknown\b",
    r"\bnot known\b",
    r"\bmain market\b",
    r"\bcommunity cent(?:er|re)\b",
    r"\bresidential area\b",
    r"\bmy area\b",
    r"\bour area\b",
    r"\bnearby\b",
    r"\bnear here\b",
    r"\bsomewhere\b",
)

GENERIC_STOP_WORDS = {
    "near",
    "by",
    "at",
    "in",
    "on",
    "the",
    "a",
    "an",
    "our",
    "my",
    "around",
    "outside",
    "inside",
    "opposite",
    "behind",
    "beside",
    "next",
    "to",
    "road",
    "street",
    "lane",
    "area",
    "market",
    "park",
    "school",
    "hospital",
    "station",
    "temple",
    "bridge",
    "centre",
    "center",
}


class SupportsHttpGet(Protocol):
    """Minimal structural protocol for httpx-like GET client."""

    def get(self, url: str, *, params: dict[str, Any], timeout: float) -> Any: ...


@dataclass(frozen=True)
class ContextLookupResult:
    verification_status: VerificationStatus
    provider: str | None = None
    source_url: str | None = None
    retrieved_at: str | None = None
    result_summary: str | None = None
    resolved_latitude: float | None = None
    resolved_longitude: float | None = None
    resolved_label: str | None = None


def is_vague_location(location_text: str | None) -> bool:
    """Return True when location text is too vague to resolve safely without guessing."""
    if not location_text:
        return True
    cleaned = location_text.strip()
    if len(cleaned) < 3:
        return True

    lowered = cleaned.lower()
    for pattern in VAGUE_LOCATION_PATTERNS:
        if re.search(pattern, lowered):
            # Allow if user also gave a comma-separated city/region (e.g. "Main market, Pune")
            if "," not in cleaned:
                return True

    tokens = re.findall(r"[a-zA-Z0-9]+", lowered)
    meaningful = [tok for tok in tokens if tok not in GENERIC_STOP_WORDS and len(tok) >= 2]
    if not meaningful:
        return True

    # Single relative phrase starting with "near ..." without comma-delimited city is ambiguous
    if re.match(r"^(?:near|around|outside|behind|opposite)\b", lowered) and "," not in cleaned:
        return True

    return False


class ContextService:
    """Fetches real contextual weather only when WEATHER_API_KEY is set and location resolves."""

    def __init__(
        self,
        *,
        weather_api_key: str | None = None,
        http_client: SupportsHttpGet | None = None,
    ) -> None:
        self._weather_api_key = (
            weather_api_key
            if weather_api_key is not None
            else os.getenv("WEATHER_API_KEY", "").strip()
        )
        self._http_client = http_client

    def lookup_weather_context(
        self,
        location_text: str | None,
    ) -> ContextLookupResult:
        """Attempt real weather lookup; never invent weather or coordinates."""
        if not self._weather_api_key:
            return ContextLookupResult(verification_status=VerificationStatus.not_checked)

        if is_vague_location(location_text):
            return ContextLookupResult(verification_status=VerificationStatus.not_checked)

        assert location_text is not None
        query = location_text.strip()
        now = datetime.now(timezone.utc).isoformat()

        try:
            geo_data = self._get_json(
                OPENWEATHER_GEO_URL,
                params={"q": query, "limit": 1, "appid": self._weather_api_key},
            )
            if not isinstance(geo_data, list) or len(geo_data) == 0:
                return ContextLookupResult(
                    verification_status=VerificationStatus.unavailable,
                    provider="OpenWeatherMap",
                    source_url="https://openweathermap.org/",
                    retrieved_at=now,
                    result_summary=(
                        f"Could not resolve '{query}' to a verified location; weather not checked."
                    ),
                )

            top_match = geo_data[0]
            lat = top_match.get("lat")
            lon = top_match.get("lon")
            if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)):
                return ContextLookupResult(
                    verification_status=VerificationStatus.unavailable,
                    provider="OpenWeatherMap",
                    source_url="https://openweathermap.org/",
                    retrieved_at=now,
                    result_summary="Geocoding response did not include valid coordinates.",
                )

            name_parts = [
                str(top_match.get("name", "")).strip(),
                str(top_match.get("state", "")).strip(),
                str(top_match.get("country", "")).strip(),
            ]
            resolved_label = ", ".join(part for part in name_parts if part) or query

            weather_data = self._get_json(
                OPENWEATHER_WEATHER_URL,
                params={
                    "lat": lat,
                    "lon": lon,
                    "units": "metric",
                    "appid": self._weather_api_key,
                },
            )
            if not isinstance(weather_data, dict):
                return ContextLookupResult(
                    verification_status=VerificationStatus.unavailable,
                    provider="OpenWeatherMap",
                    source_url="https://openweathermap.org/",
                    retrieved_at=now,
                    result_summary="Weather provider returned an unexpected payload.",
                )

            weather_list = weather_data.get("weather")
            description = "conditions unavailable"
            if isinstance(weather_list, list) and len(weather_list) > 0:
                first_w = weather_list[0]
                if isinstance(first_w, dict) and isinstance(first_w.get("description"), str):
                    description = first_w["description"]

            main_block = weather_data.get("main")
            temp_str = "unknown temp"
            humidity_str = "unknown humidity"
            if isinstance(main_block, dict):
                if isinstance(main_block.get("temp"), (int, float)):
                    temp_str = f"{main_block['temp']:.1f}°C"
                if isinstance(main_block.get("humidity"), (int, float)):
                    humidity_str = f"{int(main_block['humidity'])}% humidity"

            wind_block = weather_data.get("wind")
            wind_str = ""
            if isinstance(wind_block, dict) and isinstance(wind_block.get("speed"), (int, float)):
                wind_str = f", wind {wind_block['speed']:.1f} m/s"

            summary = (
                f"Weather near {resolved_label} (approximate match): "
                f"{description}, {temp_str}, {humidity_str}{wind_str}."
            )
            return ContextLookupResult(
                verification_status=VerificationStatus.externally_checked,
                provider="OpenWeatherMap",
                source_url="https://openweathermap.org/",
                retrieved_at=now,
                result_summary=summary,
                resolved_latitude=float(lat),
                resolved_longitude=float(lon),
                resolved_label=resolved_label,
            )
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            return ContextLookupResult(
                verification_status=VerificationStatus.unavailable,
                provider="OpenWeatherMap",
                source_url="https://openweathermap.org/",
                retrieved_at=now,
                result_summary="Weather provider request failed or timed out.",
            )

    def _get_json(
        self,
        url: str,
        *,
        params: dict[str, Any],
        timeout: float = WEATHER_TIMEOUT_SECONDS,
    ) -> Any:
        if self._http_client is not None:
            response = self._http_client.get(
                url,
                params=params,
                timeout=timeout,
            )
        else:
            with httpx.Client(timeout=timeout, headers=OSM_REQUEST_HEADERS) as client:
                response = client.get(url, params=params)
        response.raise_for_status()
        return response.json()

    def lookup_nearby_facilities(
        self,
        *,
        latitude: float,
        longitude: float,
        radius_m: int = 3000,
    ) -> tuple[Literal["ok", "unavailable"], list[NearbyFacility]]:
        """Query OpenStreetMap Overpass API (with Photon OSM fallback) for real nearby emergency facilities."""
        facilities = self._query_overpass_facilities(
            latitude=latitude,
            longitude=longitude,
            radius_m=radius_m,
        )
        if facilities is not None:
            return "ok", facilities

        fallback = self._query_photon_facilities(
            latitude=latitude,
            longitude=longitude,
            max_distance_km=max(radius_m / 1000.0, 5.0),
        )
        if fallback is not None:
            return "ok", fallback

        return "unavailable", []

    def _query_overpass_facilities(
        self,
        *,
        latitude: float,
        longitude: float,
        radius_m: int,
    ) -> list[NearbyFacility] | None:
        query = (
            f"[out:json][timeout:5];"
            f"(node[\"amenity\"~\"^(hospital|clinic|police|fire_station)$\"](around:{radius_m},{latitude},{longitude});"
            f"way[\"amenity\"~\"^(hospital|clinic|police|fire_station)$\"](around:{radius_m},{latitude},{longitude}););"
            f"out center 15;"
        )
        try:
            payload = self._get_json(
                OVERPASS_API_URL,
                params={"data": query},
                timeout=OVERPASS_TIMEOUT_SECONDS,
            )
        except (httpx.HTTPError, ValueError, TypeError):
            return None

        elements = payload.get("elements") if isinstance(payload, dict) else None
        if not isinstance(elements, list):
            return None

        facilities: list[NearbyFacility] = []
        seen_names: set[str] = set()
        for el in elements:
            if not isinstance(el, dict):
                continue
            tags = el.get("tags")
            if not isinstance(tags, dict):
                continue
            amenity = tags.get("amenity")
            if amenity not in ("hospital", "clinic", "police", "fire_station"):
                continue
            name = str(tags.get("name") or "").strip()
            if not name or name.lower() in seen_names:
                continue

            el_lat = el.get("lat")
            el_lon = el.get("lon")
            if el_lat is None or el_lon is None:
                center = el.get("center")
                if isinstance(center, dict):
                    el_lat = center.get("lat")
                    el_lon = center.get("lon")
            if not isinstance(el_lat, (int, float)) or not isinstance(el_lon, (int, float)):
                continue

            seen_names.add(name.lower())
            address_parts = [
                str(tags.get("addr:street") or "").strip(),
                str(tags.get("addr:suburb") or "").strip(),
                str(tags.get("addr:city") or "").strip(),
            ]
            address = ", ".join(p for p in address_parts if p) or None
            dist_km = _haversine_km(latitude, longitude, float(el_lat), float(el_lon))

            facilities.append(
                NearbyFacility(
                    name=name[:120],
                    category=amenity,
                    latitude=float(el_lat),
                    longitude=float(el_lon),
                    distance_km=round(dist_km, 2),
                    address=address,
                )
            )

        facilities.sort(key=lambda f: f.distance_km if f.distance_km is not None else 999.0)
        return facilities[:12]

    def _query_photon_facilities(
        self,
        *,
        latitude: float,
        longitude: float,
        max_distance_km: float,
    ) -> list[NearbyFacility] | None:
        """Fallback to Photon OSM POI search when Overpass is overloaded or rate-limited."""
        queries: list[tuple[str, str, Literal["hospital", "clinic", "police", "fire_station"]]] = [
            ("hospital", "amenity:hospital", "hospital"),
            ("clinic", "amenity:clinic", "clinic"),
            ("police", "amenity:police", "police"),
            ("fire", "amenity:fire_station", "fire_station"),
        ]
        facilities: list[NearbyFacility] = []
        seen_names: set[str] = set()
        any_succeeded = False

        for q_text, osm_tag, category in queries:
            try:
                payload = self._get_json(
                    PHOTON_OSM_URL,
                    params={
                        "q": q_text,
                        "lat": latitude,
                        "lon": longitude,
                        "osm_tag": osm_tag,
                        "limit": 6,
                    },
                    timeout=PHOTON_TIMEOUT_SECONDS,
                )
            except (httpx.HTTPError, ValueError, TypeError):
                continue

            features = payload.get("features") if isinstance(payload, dict) else None
            if not isinstance(features, list):
                continue
            any_succeeded = True

            for feat in features:
                if not isinstance(feat, dict):
                    continue
                geom = feat.get("geometry")
                props = feat.get("properties")
                if not isinstance(geom, dict) or not isinstance(props, dict):
                    continue
                coords = geom.get("coordinates")
                if not isinstance(coords, list) or len(coords) < 2:
                    continue
                f_lon, f_lat = coords[0], coords[1]
                if not isinstance(f_lat, (int, float)) or not isinstance(f_lon, (int, float)):
                    continue

                name = str(props.get("name") or "").strip()
                if not name or name.lower() in seen_names or name.lower() == q_text:
                    continue

                dist_km = _haversine_km(latitude, longitude, float(f_lat), float(f_lon))
                if dist_km > max_distance_km:
                    continue

                seen_names.add(name.lower())
                addr_parts = [
                    str(props.get("street") or "").strip(),
                    str(props.get("district") or props.get("locality") or "").strip(),
                    str(props.get("city") or "").strip(),
                ]
                address = ", ".join(p for p in addr_parts if p) or None
                facilities.append(
                    NearbyFacility(
                        name=name[:120],
                        category=category,
                        latitude=float(f_lat),
                        longitude=float(f_lon),
                        distance_km=round(dist_km, 2),
                        address=address,
                    )
                )

        if not any_succeeded:
            return None
        facilities.sort(key=lambda f: f.distance_km if f.distance_km is not None else 999.0)
        return facilities[:12]


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2) ** 2
    )
    return 2 * r_km * math.asin(math.sqrt(a))


def get_context_service() -> ContextService:
    """FastAPI dependency provider for ContextService."""
    return ContextService()
