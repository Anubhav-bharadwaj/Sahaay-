"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  CloudSun,
  FileText,
  Layers,
  ShieldAlert,
} from "lucide-react";

interface PipelineStage {
  id: string;
  code: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  detail: string;
  contractTag: string;
  ctaLabel: string;
  ctaHref: string;
  icon: typeof FileText;
  highlights: { label: string; value: string; tone: "sky" | "amber" | "emerald" | "orange" }[];
  codeSnippet: string;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: "intake",
    code: "01",
    title: "Capture messy field input",
    shortLabel: "Plain-language intake",
    subtitle: "Write naturally in your own words — no rigid forms required.",
    detail:
      "Citizens or local volunteers submit fragmented text, a rough landmark, and an optional photo. Images are analyzed strictly in memory without disk retention.",
    contractTag: "POST /api/incidents/analyze (multipart/form-data)",
    ctaLabel: "Open report intake",
    ctaHref: "/report",
    icon: FileText,
    highlights: [
      {
        label: "TEXT INPUT",
        value: "Accepts unstructured local descriptions (10–5,000 chars)",
        tone: "sky",
      },
      {
        label: "PHOTO PRIVACY",
        value: "JPEG/PNG/WebP checked in RAM — never stored on server disk",
        tone: "emerald",
      },
      {
        label: "UNCERTAIN LOCATION",
        value: "Vague landmarks stay flagged instead of guessing coordinates",
        tone: "amber",
      },
    ],
    codeSnippet: `{
  "text": "Water has entered some houses near main market...",
  "location_text": "Near the main market",
  "image": "optional_in_memory_buffer (0 bytes retained)"
}`,
  },
  {
    id: "extract",
    code: "02",
    title: "Separate facts from inference",
    shortLabel: "Gemini + Pydantic validation",
    subtitle: "AI extraction constrained by strict epistemic provenance rules.",
    detail:
      "Gemini parses the report against a strict Pydantic schema. Every statement is routed either to reported_facts (verbatim grounded) or inferred_observations (tagged with confidence).",
    contractTag: "Schema: IncidentAnalysis • Strict JSON",
    ctaLabel: "Try flood extraction",
    ctaHref: "/report?sample=flood",
    icon: Layers,
    highlights: [
      {
        label: "reported_facts[]",
        value: "Grounded strictly in citizen statements (source-attributed)",
        tone: "sky",
      },
      {
        label: "inferred_observations[]",
        value: "Cautious AI reasoning marked with Low / Medium / High confidence",
        tone: "amber",
      },
      {
        label: "urgency.is_official_classification",
        value: "Always false — AI priority is advisory, never official dispatch",
        tone: "orange",
      },
    ],
    codeSnippet: `{
  "incident_type": "flood",
  "reported_facts": [{ "fact": "Water entered houses", "source": "text" }],
  "inferred_observations": [
    { "observation": "Routes may be obstructed", "confidence": "low" }
  ],
  "missing_information": ["Exact street address", "Confirmed headcount"]
}`,
  },
  {
    id: "context",
    code: "03",
    title: "Verify weather & real coordinates",
    shortLabel: "External context lookup",
    subtitle: "Real OpenWeatherMap + OpenStreetMap checks — zero fabricated pins.",
    detail:
      "When a specific locality is supplied, SAHAAY queries OpenWeatherMap for timestamped weather and geocoding, plus Overpass for nearby hospitals, police, and fire stations.",
    contractTag: "OpenWeatherMap + Nominatim / Overpass",
    ctaLabel: "Explore live incident map",
    ctaHref: "/map",
    icon: CloudSun,
    highlights: [
      {
        label: "verification_status",
        value: "externally_checked only when live lookup succeeds; else not_checked",
        tone: "emerald",
      },
      {
        label: "MAP DISCIPLINE",
        value: "Unconfirmed localities stay in the Unmapped queue until refined",
        tone: "amber",
      },
      {
        label: "NEARBY FACILITIES",
        value: "Real hospitals, police & fire stations within 3 km of plotted pins",
        tone: "sky",
      },
    ],
    codeSnippet: `{
  "location": { "confirmed": false, "latitude": null, "longitude": null },
  "verification_status": "not_checked",
  "note": "Exact street not known — omitted from map until refined"
}`,
  },
  {
    id: "act",
    code: "04",
    title: "Guide safe human follow-up",
    shortLabel: "Action & situation briefs",
    subtitle: "Close missing-info gaps and export coordinator-ready briefs.",
    detail:
      "Coordinators review interactive checklists, refine vague addresses into map pins, record follow-up answers into revision history, and compile multi-incident situation briefs.",
    contractTag: "Workflow: New → Under Review → Action Noted → Resolved",
    ctaLabel: "Build a situation brief",
    ctaHref: "/brief",
    icon: ClipboardCheck,
    highlights: [
      {
        label: "recommended_next_steps[]",
        value: "Interactive checklist with explicit requires_human_action flags",
        tone: "emerald",
      },
      {
        label: "FOLLOW-UP REVISIONS",
        value: "Append new ground updates without losing the original report",
        tone: "sky",
      },
      {
        label: "SAFETY BOUNDARY",
        value: "Persistent 112 notice for immediate life-safety emergencies",
        tone: "orange",
      },
    ],
    codeSnippet: `{
  "recommended_next_steps": [
    { "step": "Confirm exact street or nearby landmark", "requires_human_action": true },
    { "step": "Check on elderly neighbour safely if reachable", "requires_human_action": true }
  ],
  "safety_notice": "Dial 112 in India for immediate life-threatening danger."
}`,
  },
];

const TONE_STYLES = {
  sky: "bg-sky-500/10 border-sky-500/20 text-sky-300",
  amber: "bg-amber-500/10 border-amber-500/20 text-amber-300",
  emerald: "bg-emerald-500/10 border-emerald-500/20 text-emerald-300",
  orange: "bg-orange-500/10 border-orange-500/20 text-orange-300",
};

export function LandingHowItWorks() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeStage = PIPELINE_STAGES[activeIndex];
  const ActiveIcon = activeStage.icon;

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="space-y-8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <span className="block font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
            INTERACTIVE WORKFLOW
          </span>
          <h2
            id="how-it-works-heading"
            className="font-heading text-3xl sm:text-4xl font-bold text-white leading-tight"
          >
            How SAHAAY turns noise into verified context.
          </h2>
          <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
            Click any stage below to inspect how plain-language reports flow through
            strict schema validation, external verification, and human-in-the-loop
            action checklists.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-[#94A3B8] bg-[#0E1118] border border-white/10 rounded-full px-3.5 py-1.5 self-start md:self-auto">
          <ShieldAlert className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
          <span>
            STEP {activeStage.code} OF 0{PIPELINE_STAGES.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Stepper Rail */}
        <div
          role="tablist"
          aria-label="SAHAAY processing stages"
          className="lg:col-span-5 flex flex-col gap-3"
        >
          {PIPELINE_STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isSelected = idx === activeIndex;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`stage-panel-${stage.id}`}
                id={`stage-tab-${stage.id}`}
                onClick={() => setActiveIndex(idx)}
                className={`group text-left rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#0E1118] border-orange-500/45 shadow-[0_0_30px_-10px_rgba(249,115,22,0.35)]"
                    : "bg-[#0E1118]/50 border-white/10 hover:border-white/25 hover:bg-[#0E1118]"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={`font-mono text-xs px-2.5 py-1 rounded-md border shrink-0 transition-colors ${
                      isSelected
                        ? "text-orange-300 bg-orange-500/15 border-orange-500/35"
                        : "text-[#94A3B8] bg-white/5 border-white/10 group-hover:text-white"
                    }`}
                  >
                    {stage.code}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading text-base font-bold text-white flex items-center gap-2">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? "text-orange-400" : "text-zinc-400"
                          }`}
                          aria-hidden="true"
                        />
                        {stage.shortLabel}
                      </span>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isSelected
                            ? "text-orange-400 translate-x-0.5"
                            : "text-zinc-600 group-hover:text-zinc-400"
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs sm:text-sm text-[#94A3B8] leading-snug">
                      {stage.subtitle}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Live Inspector Panel */}
        <div
          role="tabpanel"
          id={`stage-panel-${activeStage.id}`}
          aria-labelledby={`stage-tab-${activeStage.id}`}
          className="lg:col-span-7 bg-[#0E1118] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_0_50px_-16px_rgba(249,115,22,0.14)]"
        >
          {/* Inspector Header */}
          <div className="px-5 py-3.5 bg-white/[0.02] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ActiveIcon className="w-4 h-4 text-orange-400" aria-hidden="true" />
              <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                STAGE {activeStage.code} INSPECTOR
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#94A3B8] bg-white/5 border border-white/10 px-2.5 py-0.5 rounded">
              {activeStage.contractTag}
            </span>
          </div>

          <div className="p-5 sm:p-6 space-y-5 flex-1">
            <div className="space-y-2">
              <h3 className="font-heading text-xl sm:text-2xl font-bold text-white">
                {activeStage.title}
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                {activeStage.detail}
              </p>
            </div>

            {/* Key Guarantees */}
            <div className="space-y-2.5">
              {activeStage.highlights.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#07090E]/80 border border-white/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-0.5 rounded-full border self-start sm:self-auto shrink-0 ${TONE_STYLES[item.tone]}`}
                  >
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    {item.label}
                  </span>
                  <span className="text-xs sm:text-sm text-zinc-200 sm:text-right">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Contract Preview */}
            <div className="rounded-xl bg-[#07090E] border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#64748B]">
                  DATA STRUCTURE SNAPSHOT
                </span>
                <span className="font-mono text-[11px] text-emerald-400">
                  VALIDATED
                </span>
              </div>
              <pre className="font-mono text-xs text-zinc-300 overflow-x-auto leading-relaxed whitespace-pre-wrap">
                {activeStage.codeSnippet}
              </pre>
            </div>
          </div>

          {/* Inspector Footer */}
          <div className="px-5 py-4 bg-white/[0.02] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) =>
                    prev === 0 ? PIPELINE_STAGES.length - 1 : prev - 1
                  )
                }
                className="min-h-[36px] px-3 py-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev + 1) % PIPELINE_STAGES.length)
                }
                className="min-h-[36px] px-3 py-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
              >
                Next stage
              </button>
            </div>

            <Link
              href={activeStage.ctaHref}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 px-4 py-1.5 text-xs font-semibold transition-colors"
            >
              {activeStage.ctaLabel}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
