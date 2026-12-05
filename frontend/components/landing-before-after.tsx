"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Columns2,
  Eye,
  HelpCircle,
  Sparkles,
  Trees,
  Waves,
} from "lucide-react";

type TraceFocus = "all" | "facts" | "inference" | "gaps";

interface HighlightedSegment {
  text: string;
  category: "plain" | "facts" | "inference" | "gaps";
}

interface ComparisonScenario {
  key: "flood" | "branch";
  label: string;
  segments: HighlightedSegment[];
  rawLocation: string;
  rawProblems: string[];
  urgencyLabel: string;
  reportedFacts: string[];
  inferredObservations: { text: string; confidence: string }[];
  missingInfo: string[];
  nextSteps: string[];
  verificationNote: string;
}

const COMPARISON_SCENARIOS: ComparisonScenario[] = [
  {
    key: "flood",
    label: "Flood Near Main Market",
    segments: [
      { text: "There is severe flooding near our residential area. ", category: "facts" },
      { text: "Water has entered some houses. ", category: "facts" },
      { text: "A road towards the main market is blocked. ", category: "inference" },
      { text: "A resident says an elderly neighbour may need help. ", category: "facts" },
      { text: "We are near the main market, but the exact street is not known.", category: "gaps" },
    ],
    rawLocation: "Near the main market",
    rawProblems: [
      "Firsthand facts & uncertain hearsay mixed in one block",
      "Vague locality prevents accurate GPS pin placement",
      "Vulnerable elderly resident detail buried in prose",
    ],
    urgencyLabel: "AI Priority: High (suggested, non-official)",
    reportedFacts: [
      "Severe flooding near residential area; water entered some houses",
      "Road towards the main market reported blocked",
      "Resident reports an elderly neighbour may need help",
    ],
    inferredObservations: [
      {
        text: "Adjacent access routes near the market may also be obstructed",
        confidence: "Low confidence",
      },
    ],
    missingInfo: [
      "Exact street name, ward, or house landmark",
      "Confirmation of whether the elderly neighbour is safe or stranded",
    ],
    nextSteps: [
      "Confirm exact street/landmark before routing volunteers",
      "Check on elderly neighbour only if safe; dial 112 if trapped",
    ],
    verificationNote: "Not checked — vague locality stays unmapped until refined",
  },
  {
    key: "branch",
    label: "Fallen Branch on Road",
    segments: [
      { text: "A large branch has fallen across the road after heavy rain. ", category: "facts" },
      { text: "Vehicles are slowing down and one lane appears blocked. ", category: "inference" },
      { text: "This is near the community centre.", category: "gaps" },
    ],
    rawLocation: "Near the community centre",
    rawProblems: [
      "No mention of overhead power cables or injuries",
      "Casual landmark cannot be safely geocoded",
      "Unclear road clearance priority for responders",
    ],
    urgencyLabel: "AI Priority: Medium (suggested, non-official)",
    reportedFacts: [
      "Large tree branch fallen across the road after heavy rain",
      "Vehicles are slowing down near the blocked lane",
    ],
    inferredObservations: [
      {
        text: "Traffic bottleneck likely around the community centre approach",
        confidence: "Medium confidence",
      },
    ],
    missingInfo: [
      "Whether any power lines are entangled in the branch",
      "Whether anyone was injured or any vehicle damaged",
    ],
    nextSteps: [
      "Keep clear if downed electrical wires are suspected",
      "Confirm nearest cross-street and notify municipal road crew",
    ],
    verificationNote: "Not checked — prompts follow-up for cross-street coordinates",
  },
];

const SEGMENT_STYLES: Record<HighlightedSegment["category"], string> = {
  plain: "text-zinc-200",
  facts:
    "bg-sky-500/20 text-sky-100 border-b border-sky-400/60 rounded px-1 py-0.5",
  inference:
    "bg-amber-500/20 text-amber-100 border-b border-amber-400/60 rounded px-1 py-0.5",
  gaps:
    "bg-rose-500/20 text-rose-100 border-b border-rose-400/60 rounded px-1 py-0.5",
};

export function LandingBeforeAfter() {
  const [scenarioKey, setScenarioKey] = useState<"flood" | "branch">("flood");
  const [traceFocus, setTraceFocus] = useState<TraceFocus>("all");
  const [viewMode, setViewMode] = useState<"side-by-side" | "focused">(
    "side-by-side"
  );
  const [focusedSide, setFocusedSide] = useState<"before" | "after">("after");

  const scenario =
    COMPARISON_SCENARIOS.find((item) => item.key === scenarioKey) ??
    COMPARISON_SCENARIOS[0];

  const BeforeCard = (
    <div className="h-full rounded-2xl bg-[#0B0E14] border border-white/10 p-5 sm:p-6 flex flex-col justify-between gap-5">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-300">
            <AlertCircle className="w-3 h-3" aria-hidden="true" />
            BEFORE • RAW CITIZEN INPUT
          </span>
          <span className="font-mono text-[11px] text-[#64748B]">
            UNSTRUCTURED TEXT
          </span>
        </div>

        {/* Highlighted Raw Quote */}
        <blockquote className="rounded-xl bg-[#07090E] border border-white/10 p-4 text-sm sm:text-base leading-relaxed space-x-1">
          <span className="text-zinc-500">&ldquo;</span>
          {scenario.segments.map((seg, index) => {
            const isHighlighted =
              seg.category !== "plain" &&
              (traceFocus === "all" || traceFocus === seg.category);
            return (
              <span
                key={`${scenario.key}-seg-${index}`}
                className={`transition-colors duration-200 ${
                  isHighlighted
                    ? SEGMENT_STYLES[seg.category]
                    : "text-zinc-400 opacity-75"
                }`}
              >
                {seg.text}
              </span>
            );
          })}
          <span className="text-zinc-500">&rdquo;</span>
        </blockquote>

        {/* Legend for highlighted spans */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" aria-hidden="true" />
            Reported fact
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            Needs inference check
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-300 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" aria-hidden="true" />
            Missing / vague info
          </span>
        </div>

        <div className="font-mono text-xs text-zinc-400 bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2">
          LOCATION_HINT: &quot;{scenario.rawLocation}&quot; (unverified)
        </div>
      </div>

      <div className="space-y-2 pt-4 border-t border-white/10">
        <span className="font-mono text-[11px] uppercase tracking-wider text-rose-400">
          WHY RAW NOTES SLOW RESPONSE
        </span>
        <ul className="space-y-1.5">
          {scenario.rawProblems.map((problem) => (
            <li
              key={problem}
              className="text-xs sm:text-sm text-[#94A3B8] flex items-start gap-2"
            >
              <span
                className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-1.5 shrink-0"
                aria-hidden="true"
              />
              <span>{problem}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  const AfterCard = (
    <div className="h-full rounded-2xl bg-[#0E1118] border border-emerald-500/25 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_0_45px_-18px_rgba(16,185,129,0.2)]">
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            AFTER • SAHAAY STRUCTURED DOSSIER
          </span>
          <span className="font-mono text-[11px] text-orange-300 bg-orange-500/10 border border-orange-500/20 px-2.5 py-0.5 rounded">
            {scenario.urgencyLabel}
          </span>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() =>
              setTraceFocus((prev) => (prev === "facts" ? "all" : "facts"))
            }
            className={`w-full text-left rounded-xl border p-3.5 space-y-1 transition-all cursor-pointer ${
              traceFocus === "facts"
                ? "bg-sky-500/15 border-sky-400/50"
                : "bg-white/[0.03] border-white/10 hover:border-sky-400/35"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                USER REPORTED FACTS ({scenario.reportedFacts.length})
              </span>
              <span className="font-mono text-[10px] text-[#64748B]">
                Click to highlight source
              </span>
            </div>
            <ul className="space-y-1">
              {scenario.reportedFacts.map((fact) => (
                <li key={fact} className="text-xs sm:text-sm text-[#F8FAFC]">
                  • {fact}
                </li>
              ))}
            </ul>
          </button>

          <button
            type="button"
            onClick={() =>
              setTraceFocus((prev) =>
                prev === "inference" ? "all" : "inference"
              )
            }
            className={`w-full text-left rounded-xl border p-3.5 space-y-1 transition-all cursor-pointer ${
              traceFocus === "inference"
                ? "bg-amber-500/20 border-amber-400/50"
                : "bg-amber-500/10 border-amber-500/20 hover:border-amber-400/45"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                AI INTERPRETATION (EXPLICITLY TAGGED)
              </span>
              <span className="font-mono text-[10px] text-amber-200/70">
                Click to highlight source
              </span>
            </div>
            {scenario.inferredObservations.map((obs) => (
              <p key={obs.text} className="text-xs sm:text-sm text-[#F8FAFC]">
                • {obs.text}{" "}
                <span className="font-mono text-[11px] text-amber-300">
                  ({obs.confidence})
                </span>
              </p>
            ))}
          </button>

          <button
            type="button"
            onClick={() =>
              setTraceFocus((prev) => (prev === "gaps" ? "all" : "gaps"))
            }
            className={`w-full text-left rounded-xl border p-3.5 space-y-1 transition-all cursor-pointer ${
              traceFocus === "gaps"
                ? "bg-rose-500/15 border-rose-400/50"
                : "bg-[#07090E]/90 border-white/10 hover:border-rose-400/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-rose-300">
                <HelpCircle className="w-3 h-3" aria-hidden="true" />
                MISSING INFORMATION TO CHECK
              </span>
              <span className="font-mono text-[10px] text-[#64748B]">
                Click to highlight source
              </span>
            </div>
            <ul className="space-y-1">
              {scenario.missingInfo.map((gap) => (
                <li key={gap} className="text-xs sm:text-sm text-[#94A3B8]">
                  • {gap}
                </li>
              ))}
            </ul>
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono text-zinc-400">
          LOCATION: <strong className="text-amber-300">Unconfirmed</strong>
        </span>
        <span className="font-mono text-[11px] text-[#64748B]">
          {scenario.verificationNote}
        </span>
      </div>
    </div>
  );

  return (
    <section
      id="before-after"
      aria-labelledby="before-after-heading"
      className="space-y-7"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <span className="block font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
            BEFORE &amp; AFTER TRANSFORMATION
          </span>
          <h2
            id="before-after-heading"
            className="font-heading text-3xl sm:text-4xl font-bold text-white leading-tight"
          >
            Compare raw citizen messages against structured dossiers.
          </h2>
          <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
            Click any provenance card on the right—or filter below—to trace exact
            sentences from the messy input into structured facts, AI guesses, and
            open gaps.
          </p>
        </div>

        {/* Scenario + View Mode Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Choose comparison scenario"
            className="inline-flex rounded-full bg-[#0E1118] border border-white/10 p-1"
          >
            <button
              type="button"
              onClick={() => {
                setScenarioKey("flood");
                setTraceFocus("all");
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                scenarioKey === "flood"
                  ? "bg-orange-500/20 text-orange-300 border border-orange-500/35"
                  : "text-[#94A3B8] hover:text-white border border-transparent"
              }`}
            >
              <Waves className="w-3.5 h-3.5" aria-hidden="true" />
              Flood Report
            </button>
            <button
              type="button"
              onClick={() => {
                setScenarioKey("branch");
                setTraceFocus("all");
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                scenarioKey === "branch"
                  ? "bg-orange-500/20 text-orange-300 border border-orange-500/35"
                  : "text-[#94A3B8] hover:text-white border border-transparent"
              }`}
            >
              <Trees className="w-3.5 h-3.5" aria-hidden="true" />
              Fallen Branch
            </button>
          </div>

          <div
            role="group"
            aria-label="Comparison layout mode"
            className="inline-flex rounded-full bg-[#0E1118] border border-white/10 p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode("side-by-side")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === "side-by-side"
                  ? "bg-white text-[#07090E]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              Side-by-Side
            </button>
            <button
              type="button"
              onClick={() => setViewMode("focused")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === "focused"
                  ? "bg-white text-[#07090E]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Single Focus
            </button>
          </div>
        </div>
      </div>

      {/* Trace Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0E1118] border border-white/10 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-orange-300">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            TRACE PROVENANCE:
          </span>
          {(
            [
              { id: "all", label: "All Highlights" },
              { id: "facts", label: "Facts Only" },
              { id: "inference", label: "AI Inferences" },
              { id: "gaps", label: "Missing Gaps" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTraceFocus(tab.id)}
              className={`font-mono text-xs px-3 py-1 rounded-full border transition-colors cursor-pointer ${
                traceFocus === tab.id
                  ? "bg-white text-[#07090E] border-white font-semibold"
                  : "bg-white/5 text-[#94A3B8] border-white/10 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          href={`/report?sample=${scenario.key}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-300 hover:text-orange-200 transition-colors"
        >
          Run this {scenario.key} sample live
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Comparison Content — Full Readability Guaranteed */}
      {viewMode === "side-by-side" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          <div>{BeforeCard}</div>
          <div>{AfterCard}</div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-center">
            <div
              role="tablist"
              aria-label="Toggle between before and after dossier"
              className="inline-flex rounded-full bg-[#0E1118] border border-white/10 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={focusedSide === "before"}
                onClick={() => setFocusedSide("before")}
                className={`rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  focusedSide === "before"
                    ? "bg-rose-500/20 text-rose-200 border border-rose-500/40"
                    : "text-[#94A3B8] hover:text-white border border-transparent"
                }`}
              >
                Before: Raw Citizen Note
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={focusedSide === "after"}
                onClick={() => setFocusedSide("after")}
                className={`rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  focusedSide === "after"
                    ? "bg-emerald-500/20 text-emerald-200 border border-emerald-500/40"
                    : "text-[#94A3B8] hover:text-white border border-transparent"
                }`}
              >
                After: SAHAAY Structured Dossier
              </button>
            </div>
          </div>

          <div className="max-w-3xl mx-auto">
            {focusedSide === "before" ? BeforeCard : AfterCard}
          </div>
        </div>
      )}
    </section>
  );
}
