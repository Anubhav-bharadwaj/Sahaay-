"use client";

import { useState } from "react";
import { Building2, Loader2, MapPin, Shield } from "lucide-react";
import { ApiRequestError, fetchNearbyFacilities } from "@/lib/api";
import { LeafletMap } from "@/components/leaflet-map";
import type { MapMarkerItem } from "@/components/leaflet-map-inner";
import type { NearbyFacilitiesResponse } from "@/lib/types";

interface NearbyFacilitiesPanelProps {
  incidentId: string;
  latitude: number | null;
  longitude: number | null;
  locationLabel: string | null;
}

const CATEGORY_COLORS: Record<string, string> = {
  hospital: "#10B981",
  clinic: "#34D399",
  police: "#38BDF8",
  fire_station: "#FB7185",
};

export function NearbyFacilitiesPanel({
  incidentId,
  latitude,
  longitude,
  locationLabel,
}: NearbyFacilitiesPanelProps) {
  const [data, setData] = useState<NearbyFacilitiesResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const hasCoords = latitude !== null && longitude !== null;

  async function handleLookup() {
    if (loading || !hasCoords) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetchNearbyFacilities(incidentId);
      setData(resp);
    } catch (err) {
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to query OpenStreetMap Overpass API.");
      }
    } finally {
      setLoading(false);
    }
  }

  const markers: MapMarkerItem[] = [];
  if (hasCoords) {
    markers.push({
      id: `incident-${incidentId}`,
      latitude,
      longitude,
      title: locationLabel || "Reported incident area",
      subtitle: "Approximate geocoded location",
      color: "#F97316",
      radius: 9,
    });
  }
  if (data?.facilities) {
    for (let i = 0; i < data.facilities.length; i++) {
      const f = data.facilities[i];
      markers.push({
        id: `fac-${i}-${f.name}`,
        latitude: f.latitude,
        longitude: f.longitude,
        title: f.name,
        subtitle: `${f.category.replace("_", " ")} · ${f.distance_km ?? "?"} km`,
        color: CATEGORY_COLORS[f.category] ?? "#38BDF8",
        radius: 6,
      });
    }
  }

  return (
    <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-base font-bold text-white flex items-center gap-2">
          <Building2 className="w-4 h-4 text-orange-400" aria-hidden="true" />
          Map &amp; Nearby Facilities
        </h2>
        <span className="font-mono text-[11px] text-[#64748B]">OSM</span>
      </div>

      {!hasCoords ? (
        <div className="rounded-xl bg-[#07090E] border border-white/10 p-3 text-xs text-[#94A3B8] space-y-1">
          <p className="font-semibold text-white">No coordinates resolved</p>
          <p>
            Refine and save a specific city or locality in Location above to
            plot an OpenStreetMap view and query nearby hospitals, police, or
            fire stations.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <LeafletMap
            center={[latitude, longitude]}
            zoom={13}
            markers={markers}
            heightClassName="h-52"
            allowScrollZoom={false}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleLookup()}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white px-4 py-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" aria-hidden="true" />
                Querying OpenStreetMap...
              </>
            ) : (
              <>
                <MapPin className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                {data ? "Refresh nearby facilities" : "Find nearby emergency facilities (OSM)"}
              </>
            )}
          </button>

          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}

          {data && (
            <div className="space-y-2">
              <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{data.disclaimer}</span>
              </p>

              {data.status === "unavailable" ? (
                <p className="text-xs text-amber-400">
                  OpenStreetMap Overpass API is temporarily unavailable.
                </p>
              ) : data.facilities.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  No named hospitals, police, or fire stations found within 3 km
                  on OpenStreetMap.
                </p>
              ) : (
                <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {data.facilities.map((fac, idx) => (
                    <li
                      key={`${fac.name}-${idx}`}
                      className="rounded-lg bg-[#07090E] border border-white/10 px-3 py-2 text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {fac.name}
                        </p>
                        <p className="text-[#94A3B8] capitalize">
                          {fac.category.replace("_", " ")}
                          {fac.address ? ` · ${fac.address}` : ""}
                        </p>
                      </div>
                      {fac.distance_km !== null && (
                        <span className="font-mono text-[11px] text-emerald-400 whitespace-nowrap">
                          {fac.distance_km} km
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
