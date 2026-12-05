"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { ApiRequestError, fetchSystemStatus } from "@/lib/api";
import { ApiHealthBadge } from "@/components/api-health-badge";
import type { SystemStatusResponse } from "@/lib/types";

export function SystemStatusView() {
  const [status, setStatus] = useState<SystemStatusResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchSystemStatus(controller.signal)
      .then((data) => setStatus(data))
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (err instanceof ApiRequestError || err instanceof Error) {
          setError(err.message);
        } else {
          setError("Could not load system status.");
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-8 flex items-center justify-center gap-3 text-[#94A3B8]">
        <Loader2 className="w-5 h-5 animate-spin text-orange-400" aria-hidden="true" />
        <span className="text-sm">Inspecting live backend readiness...</span>
      </div>
    );
  }

  if (error || !status) {
    return (
      <div
        role="alert"
        className="bg-[#0E1118] border border-rose-500/30 rounded-2xl p-6 flex items-start gap-3 text-rose-300"
      >
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
        <div>
          <h2 className="font-heading text-base font-bold text-white">
            Unable to read backend system status
          </h2>
          <p className="text-sm text-[#94A3B8]">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-[#94A3B8]">
              Gemini Extraction
            </span>
            <span
              className={`font-mono text-xs px-2.5 py-0.5 rounded-full border ${
                status.gemini_configured
                  ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                  : "text-amber-400 bg-amber-500/10 border-amber-500/20"
              }`}
            >
              {status.gemini_configured ? "Configured" : "Not configured"}
            </span>
          </div>
          <p className="font-mono text-sm text-white">{status.gemini_model}</p>
          <p className="text-xs text-[#64748B]">Server-side SDK only</p>
        </div>

        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-[#94A3B8]">
              Weather &amp; Geocoding
            </span>
            <span
              className={`font-mono text-xs px-2.5 py-0.5 rounded-full border ${
                status.weather_configured
                  ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                  : "text-amber-400 bg-amber-500/10 border-amber-500/20"
              }`}
            >
              {status.weather_configured ? "Live" : "Not checked"}
            </span>
          </div>
          <p className="text-sm font-semibold text-white">
            {status.weather_provider}
          </p>
          <p className="text-xs text-[#64748B]">{status.geocoding_provider}</p>
        </div>

        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-[#94A3B8]">
              Directory &amp; Storage
            </span>
            <ApiHealthBadge />
          </div>
          <p className="text-sm font-semibold text-white">
            {status.facilities_provider}
          </p>
          <p className="text-xs text-[#64748B] flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
            {status.database_type}
          </p>
        </div>
      </div>

      <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" aria-hidden="true" />
          <h2 className="font-heading text-lg font-bold text-white">
            Enforced Safety, Privacy &amp; Validation Guardrails
          </h2>
        </div>

        <p className="text-xs font-mono text-orange-300 bg-orange-500/10 border border-orange-500/20 rounded-xl px-3.5 py-2.5">
          Image Handling Policy: {status.image_retention}
        </p>

        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {status.safety_invariants.map((rule, idx) => (
            <li
              key={idx}
              className="rounded-xl bg-[#07090E] border border-white/10 px-4 py-3 text-sm text-zinc-200 flex items-start gap-2.5"
            >
              <CheckCircle2
                className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
