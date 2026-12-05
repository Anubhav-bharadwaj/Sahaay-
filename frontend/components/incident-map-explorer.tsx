"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  MapPin,
  MapPinOff,
  RefreshCw,
} from "lucide-react";
import { ApiRequestError, listIncidents } from "@/lib/api";
import { LeafletMap } from "@/components/leaflet-map";
import type { MapMarkerItem } from "@/components/leaflet-map-inner";
import {
  IncidentCategoryBadge,
  PrioritySuggestionBadge,
  VerificationBadge,
} from "@/components/status-badge";
import type { IncidentSummaryItem } from "@/lib/types";

const URGENCY_MARKER_COLORS: Record<string, string> = {
  high: "#FB7185",
  medium: "#FBBF24",
  low: "#34D399",
  unknown: "#F97316",
};

export function IncidentMapExplorer() {
  const [items, setItems] = useState<IncidentSummaryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await listIncidents({ limit: 100 }, signal);
      setItems(resp.items);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load incidents for map.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  if (loading) {
    return (
      <div
        role="status"
        className="bg-[#0E1118] border border-white/10 rounded-2xl p-8 flex items-center justify-center gap-3 text-[#94A3B8]"
      >
        <Loader2 className="w-5 h-5 animate-spin text-orange-400" aria-hidden="true" />
        <span className="text-sm font-medium">Loading incident locations...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="bg-[#0E1118] border border-rose-500/30 rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-heading text-base font-bold text-white">
              Unable to load map data
            </h2>
            <p className="text-sm text-[#94A3B8]">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-xs font-semibold px-4 py-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  const geocoded = items.filter(
    (item) =>
      typeof item.latitude === "number" && typeof item.longitude === "number"
  );
  const unmapped = items.filter(
    (item) =>
      typeof item.latitude !== "number" || typeof item.longitude !== "number"
  );

  const markers: MapMarkerItem[] = geocoded.map((item) => ({
    id: item.id,
    latitude: item.latitude as number,
    longitude: item.longitude as number,
    title: item.location_text || item.incident_type,
    subtitle: `${item.incident_type} · AI priority: ${item.urgency_suggestion}`,
    color: URGENCY_MARKER_COLORS[item.urgency_suggestion] ?? "#F97316",
    radius: 8,
  }));

  const defaultCenter: [number, number] =
    markers.length > 0
      ? [markers[0].latitude, markers[0].longitude]
      : [20.5937, 78.9629];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 space-y-4">
        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-[#94A3B8]">
              REAL GEOCODED PINS ONLY: {geocoded.length} PLOTTED · {unmapped.length} UNMAPPED
            </span>
            <span className="font-mono text-[11px] text-emerald-400">
              OpenStreetMap
            </span>
          </div>

          {geocoded.length > 0 ? (
            <LeafletMap
              center={defaultCenter}
              zoom={13}
              markers={markers}
              heightClassName="h-[420px]"
              allowScrollZoom={true}
            />
          ) : (
            <div className="h-72 rounded-xl border border-dashed border-white/15 bg-[#07090E] flex flex-col items-center justify-center text-center p-6 space-y-3">
              <MapPinOff className="w-8 h-8 text-[#64748B]" aria-hidden="true" />
              <div className="space-y-1 max-w-md">
                <h2 className="font-heading text-base font-bold text-white">
                  No geocoded coordinates yet
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  SAHAAY never invents map pins for vague locations like
                  &ldquo;Near the main market&rdquo;. Submit or refine an
                  incident with a city or locality (e.g.,{" "}
                  <span className="text-white">Indiranagar, Bengaluru</span>) to
                  resolve real coordinates via OpenWeatherMap Geocoding.
                </p>
              </div>
              <Link
                href="/report"
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-xs font-semibold px-4 py-1.5"
              >
                Submit report with city/locality
              </Link>
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-4 space-y-4">
        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
          <h2 className="font-heading text-base font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            Plotted Incidents ({geocoded.length})
          </h2>
          {geocoded.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              None yet. Incidents appear here once geocoded.
            </p>
          ) : (
            <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {geocoded.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl bg-[#07090E] border border-white/10 p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <IncidentCategoryBadge type={item.incident_type} />
                    <PrioritySuggestionBadge level={item.urgency_suggestion} />
                  </div>
                  <p className="text-xs text-zinc-200 line-clamp-2">
                    {item.summary}
                  </p>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-[#64748B]">
                      {item.latitude?.toFixed(3)}, {item.longitude?.toFixed(3)}
                    </span>
                    <Link
                      href={`/incidents/${item.id}`}
                      className="inline-flex items-center gap-1 font-semibold text-orange-300 hover:text-orange-200"
                    >
                      Open
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
          <h2 className="font-heading text-base font-bold text-white flex items-center gap-2">
            <MapPinOff className="w-4 h-4 text-amber-400" aria-hidden="true" />
            Unconfirmed / Unmapped ({unmapped.length})
          </h2>
          <p className="text-xs text-[#94A3B8]">
            These reports have vague or unresolved locations and are intentionally
            omitted from the map.
          </p>
          <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {unmapped.map((item) => (
              <li
                key={item.id}
                className="rounded-xl bg-[#07090E] border border-white/10 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <VerificationBadge status={item.verification_status} />
                  <Link
                    href={`/incidents/${item.id}`}
                    className="text-xs font-semibold text-orange-300 hover:underline"
                  >
                    Refine location
                  </Link>
                </div>
                <p className="text-xs text-zinc-300 truncate">
                  {item.location_text ?? "No location provided"}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
