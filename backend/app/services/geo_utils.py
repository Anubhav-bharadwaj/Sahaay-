"""Geospatial heuristics, distance helpers, and bounded TTL cache for ContextService."""

from __future__ import annotations

from collections import OrderedDict
import math
import re
import threading
import time
from typing import Generic, TypeVar

CACHE_MAX_ENTRIES = 128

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

GENERIC_STOP_WORDS = frozenset(
    {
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
)

_T = TypeVar("_T")


class BoundedTTLCache(Generic[_T]):
    """Thread-safe in-memory LRU+TTL cache to avoid redundant external lookups."""

    def __init__(self, *, max_entries: int = CACHE_MAX_ENTRIES) -> None:
        self._max_entries = max_entries
        self._lock = threading.Lock()
        self._store: OrderedDict[str, tuple[float, _T]] = OrderedDict()

    def get(self, key: str) -> _T | None:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._store[key]
                return None
            self._store.move_to_end(key)
            return value

    def set(self, key: str, value: _T, *, ttl_seconds: float) -> None:
        expires_at = time.monotonic() + ttl_seconds
        with self._lock:
            self._store[key] = (expires_at, value)
            self._store.move_to_end(key)
            while len(self._store) > self._max_entries:
                self._store.popitem(last=False)


def is_vague_location(location_text: str | None) -> bool:
    """Return True when location text is too vague to resolve safely without guessing."""
    if not location_text:
        return True
    cleaned = location_text.strip()
    if len(cleaned) < 3:
        return True

    lowered = cleaned.lower()
    for pattern in VAGUE_LOCATION_PATTERNS:
        if re.search(pattern, lowered) and "," not in cleaned:
            return True

    tokens = re.findall(r"[a-zA-Z0-9]+", lowered)
    meaningful = [tok for tok in tokens if tok not in GENERIC_STOP_WORDS and len(tok) >= 2]
    if not meaningful:
        return True

    if re.match(r"^(?:near|around|outside|behind|opposite)\b", lowered) and "," not in cleaned:
        return True

    return False


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two WGS84 coordinates."""
    earth_radius_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2) ** 2
    )
    return 2 * earth_radius_km * math.asin(math.sqrt(a))
