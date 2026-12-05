"use client";

import { useState } from "react";
import { CheckCircle2, Edit3, Loader2, MapPin } from "lucide-react";
import { ApiRequestError, updateIncidentLocation } from "@/lib/api";
import type { IncidentDetailResponse, LocationInfo } from "@/lib/types";

interface LocationMatchControlProps {
  incidentId: string;
  initialLocation: LocationInfo;
  fallbackLocationText: string | null;
  onLocationUpdated?: (updated: IncidentDetailResponse) => void;
}

export function LocationMatchControl({
  incidentId,
  initialLocation,
  fallbackLocationText,
  onLocationUpdated,
}: LocationMatchControlProps) {
  const [location, setLocation] = useState<LocationInfo>(initialLocation);
  const [editing, setEditing] = useState<boolean>(false);
  const [draftText, setDraftText] = useState<string>(
    initialLocation.reported_text ?? fallbackLocationText ?? ""
  );
  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const displayedText =
    location.reported_text || fallbackLocationText || "Not provided";
  const hasApproxCoords =
    location.latitude !== null && location.longitude !== null;

  async function saveLocation(nextText: string | null, confirmed: boolean) {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const updated = await updateIncidentLocation(incidentId, {
        location_text: nextText,
        confirmed,
      });
      setLocation(updated.analysis.location);
      setDraftText(
        updated.analysis.location.reported_text ?? updated.location_text ?? ""
      );
      setEditing(false);
      setFeedback(
        confirmed
          ? "Location confirmed by user."
          : "Location match marked as unconfirmed."
      );
      onLocationUpdated?.(updated);
    } catch (err) {
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Could not update location.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-start gap-2">
        <MapPin className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white">Location:</span>
            <span className="text-zinc-300 break-words">{displayedText}</span>
          </div>

          <div>
            {location.confirmed ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Location match: confirmed by user
              </span>
            ) : hasApproxCoords ? (
              <span className="inline-block text-xs font-medium text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                Location match: approximate
              </span>
            ) : (
              <span className="inline-block text-xs font-medium text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                Unconfirmed
              </span>
            )}
          </div>

          {hasApproxCoords && (
            <p className="font-mono text-xs text-[#64748B]">
              Coords: {location.latitude?.toFixed(4)}, {location.longitude?.toFixed(4)}
            </p>
          )}

          {!editing ? (
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              {!location.confirmed && displayedText !== "Not provided" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveLocation(displayedText, true)}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 underline cursor-pointer disabled:opacity-50"
                >
                  Confirm location
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer disabled:opacity-50"
              >
                <Edit3 className="w-3 h-3" aria-hidden="true" />
                {displayedText === "Not provided"
                  ? "Add location"
                  : "Refine location"}
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = draftText.trim();
                if (!trimmed) {
                  setError("Please enter a locality, landmark, or address.");
                  return;
                }
                void saveLocation(trimmed, true);
              }}
              className="flex flex-wrap items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={draftText}
                disabled={saving}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="City, locality, or landmark"
                aria-label="Refine location text"
                className="min-h-[38px] flex-1 min-w-[180px] rounded-lg border border-white/15 bg-[#07090E] px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/60"
              />
              <button
                type="submit"
                disabled={saving}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-xs font-semibold px-3.5 py-1.5 cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
                Save &amp; confirm
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setError(null);
                }}
                className="min-h-[38px] rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-300 px-3 py-1.5 cursor-pointer"
              >
                Cancel
              </button>
            </form>
          )}

          {feedback && (
            <p role="status" aria-atomic="true" className="text-xs text-emerald-400">
              {feedback}
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
