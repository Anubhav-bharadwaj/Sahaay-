"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  CloudSun,
  FileSearch,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface AnalysisPipelineVisualizerProps {
  hasImage: boolean;
  imageName?: string | null;
  hasLocation: boolean;
  locationHint?: string;
  charCount: number;
}

interface PipelineStepSpec {
  id: string;
  label: string;
  detail: string;
  activateAtMs: number;
  icon: typeof FileSearch;
}

export function AnalysisPipelineVisualizer({
  hasImage,
  imageName,
  hasLocation,
  locationHint,
  charCount,
}: AnalysisPipelineVisualizerProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setElapsedMs(3200);
      return;
    }

    const start = Date.now();
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 250);
    return () => window.clearInterval(interval);
  }, []);

  const steps: PipelineStepSpec[] = [
    {
      id: "intake",
      label: "Packaging citizen intake",
      detail: hasImage
        ? `${charCount} chars + ${imageName ?? "photo"} buffered in RAM (zero disk retention)`
        : `${charCount} chars plain-language description prepared`,
      activateAtMs: 0,
      icon: FileSearch,
    },
    {
      id: "gemini",
      label: "Gemini multimodal extraction",
      detail:
        "Separating verbatim reported_facts from cautious inferred_observations",
      activateAtMs: 650,
      icon: Sparkles,
    },
    {
      id: "pydantic",
      label: "Pydantic schema & gap detection",
      detail:
        "Validating JSON structure, non-official urgency tag & missing_information",
      activateAtMs: 1450,
      icon: ShieldCheck,
    },
    {
      id: "context",
      label: "External weather & geocode check",
      detail: hasLocation
        ? `Checking OpenWeatherMap & locality resolution for "${locationHint}"`
        : "No locality supplied — marking verification_status as not_checked",
      activateAtMs: 2250,
      icon: CloudSun,
    },
    {
      id: "checklist",
      label: "Composing human safety checklist",
      detail:
        "Generating recommended_next_steps & persisting dossier to workspace DB",
      activateAtMs: 3050,
      icon: ClipboardCheck,
    },
  ];

  // Determine which step is currently active
  let currentStepIndex = 0;
  for (let i = 0; i < steps.length; i += 1) {
    if (elapsedMs >= steps[i].activateAtMs) {
      currentStepIndex = i;
    }
  }

  // Smoothly cap visual progress around 92% until server returns
  const progressPct = Math.min(92, Math.round(18 + (elapsedMs / 4200) * 74));

  const streamFields = [
    {
      key: "reported_facts[]",
      status: currentStepIndex >= 1 ? "Extracted" : "Queued",
      tone: currentStepIndex >= 1 ? "text-sky-300 border-sky-500/25 bg-sky-500/10" : "text-zinc-500 border-white/10 bg-white/[0.02]",
    },
    {
      key: "inferred_observations[]",
      status: currentStepIndex >= 1 ? "Confidence Tagged" : "Queued",
      tone: currentStepIndex >= 1 ? "text-amber-300 border-amber-500/25 bg-amber-500/10" : "text-zinc-500 border-white/10 bg-white/[0.02]",
    },
    {
      key: "missing_information[]",
      status: currentStepIndex >= 2 ? "Validated" : "Queued",
      tone: currentStepIndex >= 2 ? "text-orange-300 border-orange-500/25 bg-orange-500/10" : "text-zinc-500 border-white/10 bg-white/[0.02]",
    },
    {
      key: "verification_status",
      status: currentStepIndex >= 3 ? (hasLocation ? "Checking API" : "Not Checked") : "Queued",
      tone: currentStepIndex >= 3 ? "text-emerald-300 border-emerald-500/25 bg-emerald-500/10" : "text-zinc-500 border-white/10 bg-white/[0.02]",
    },
    {
      key: "recommended_next_steps[]",
      status: currentStepIndex >= 4 ? "Building Checklist" : "Queued",
      tone: currentStepIndex >= 4 ? "text-emerald-300 border-emerald-500/25 bg-emerald-500/10" : "text-zinc-500 border-white/10 bg-white/[0.02]",
    },
  ];

  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Live AI incident analysis in progress"
      className="relative overflow-hidden rounded-2xl border border-orange-500/35 bg-[#0E1118] shadow-[0_0_55px_-14px_rgba(249,115,22,0.35)]"
    >
      {/* Top animated progress bar */}
      <div className="h-1 w-full bg-white/5 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-orange-500 via-rose-500 to-amber-400 transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Header bar */}
      <div className="px-5 py-3.5 bg-white/[0.02] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-orange-500" />
          </span>
          <span className="font-mono text-xs uppercase tracking-wider text-white">
            SAHAAY AI PIPELINE ACTIVE
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-orange-300">{progressPct}%</span>
          <span className="text-[#94A3B8] bg-white/5 border border-white/10 px-2.5 py-0.5 rounded">
            {(elapsedMs / 1000).toFixed(1)}s
          </span>
        </div>
      </div>

      {/* Body Grid */}
      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Pipeline Stages */}
        <div className="lg:col-span-7 space-y-2.5">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = idx < currentStepIndex;
            const isActive = idx === currentStepIndex;

            return (
              <div
                key={step.id}
                className={`rounded-xl border px-3.5 py-3 flex items-start gap-3 transition-all duration-300 ${
                  isActive
                    ? "bg-orange-500/10 border-orange-500/40 shadow-[0_0_24px_-8px_rgba(249,115,22,0.45)]"
                    : isCompleted
                    ? "bg-emerald-500/[0.06] border-emerald-500/20"
                    : "bg-[#07090E]/60 border-white/5 opacity-60"
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isCompleted ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : isActive ? (
                    <Loader2
                      className="w-4 h-4 text-orange-400 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Icon
                      className="w-4 h-4 text-zinc-500"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs sm:text-sm font-semibold ${
                        isActive
                          ? "text-white"
                          : isCompleted
                          ? "text-emerald-200"
                          : "text-zinc-400"
                      }`}
                    >
                      {step.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                      {isCompleted ? "DONE" : isActive ? "RUNNING" : "WAIT"}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-snug">
                    {step.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Schema Stream Preview */}
        <div className="lg:col-span-5 rounded-xl bg-[#07090E] border border-white/10 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-orange-300">
                SCHEMA OUTPUT STREAM
              </span>
              <span className="font-mono text-[10px] text-[#64748B]">
                IncidentAnalysis
              </span>
            </div>

            <div className="space-y-2">
              {streamFields.map((field) => (
                <div
                  key={field.key}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.02] border border-white/5 px-3 py-2 transition-all duration-300"
                >
                  <code className="font-mono text-[11px] text-zinc-300 truncate">
                    {field.key}
                  </code>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded-full border shrink-0 transition-colors ${field.tone}`}
                  >
                    {field.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="font-mono text-[11px] text-[#64748B] leading-relaxed border-t border-white/10 pt-3">
            Awaiting live backend response (/api/incidents/analyze). Redirecting
            automatically once validated dossier is saved.
          </p>
        </div>
      </div>
    </section>
  );
}
