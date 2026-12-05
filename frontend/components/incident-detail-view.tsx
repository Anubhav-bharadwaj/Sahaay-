"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { ApiRequestError, getIncident } from "@/lib/api";
import { IncidentSummary } from "@/components/incident-summary";
import type { IncidentDetailResponse } from "@/lib/types";

interface IncidentDetailViewProps {
  incidentId: string;
}

export function IncidentDetailView({ incidentId }: IncidentDetailViewProps) {
  const [incident, setIncident] = useState<IncidentDetailResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<{ message: string; isNotFound: boolean } | null>(
    null
  );

  const loadIncident = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await getIncident(incidentId, signal);
        setIncident(data);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof ApiRequestError) {
          setError({
            message: err.message,
            isNotFound: err.status === 404,
          });
        } else if (err instanceof Error) {
          setError({ message: err.message, isNotFound: false });
        } else {
          setError({
            message: "Unable to load incident details.",
            isNotFound: false,
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [incidentId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadIncident(controller.signal);
    return () => controller.abort();
  }, [loadIncident]);

  if (loading) {
    return (
      <div
        role="status"
        className="bg-[#0E1118] border border-white/10 rounded-2xl p-8 flex items-center justify-center gap-3 text-[#94A3B8]"
      >
        <Loader2 className="w-5 h-5 animate-spin text-orange-400" aria-hidden="true" />
        <span className="text-sm font-medium">Loading saved incident report...</span>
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
          <AlertTriangle
            className="w-5 h-5 text-rose-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h1 className="font-heading text-lg font-bold text-white">
              {error.isNotFound ? "Incident report not found" : "Unable to load report"}
            </h1>
            <p className="text-sm text-[#94A3B8]">{error.message}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {!error.isNotFound && (
            <button
              type="button"
              onClick={() => void loadIncident()}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-sm font-semibold px-5 py-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </button>
          )}
          <Link
            href="/incidents"
            className="min-h-[42px] inline-flex items-center rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-white text-sm font-medium px-5 py-2"
          >
            View incident history
          </Link>
        </div>
      </div>
    );
  }

  if (!incident) {
    return null;
  }

  return <IncidentSummary incident={incident} onIncidentUpdated={setIncident} />;
}
