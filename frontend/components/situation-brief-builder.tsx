"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Copy,
  Layers,
  Loader2,
  ShieldAlert,
  Square,
} from "lucide-react";
import {
  ApiRequestError,
  listIncidents,
  synthesizeSituationBrief,
} from "@/lib/api";
import {
  IncidentCategoryBadge,
  PrioritySuggestionBadge,
} from "@/components/status-badge";
import type { IncidentSummaryItem, SituationBriefResponse } from "@/lib/types";

interface SituationBriefBuilderProps {
  initialIds?: string[];
}

export function SituationBriefBuilder({
  initialIds = [],
}: SituationBriefBuilderProps) {
  const [incidents, setIncidents] = useState<IncidentSummaryItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(initialIds);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [synthesizing, setSynthesizing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [briefResp, setBriefResp] = useState<SituationBriefResponse | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const loadIncidents = useCallback(async (signal?: AbortSignal) => {
    setLoadingList(true);
    setError(null);
    try {
      const data = await listIncidents({ limit: 50 }, signal);
      setIncidents(data.items);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load incidents.");
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadIncidents(controller.signal);
    return () => controller.abort();
  }, [loadIncidents]);

  function toggleId(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  }

  async function handleGenerate() {
    if (synthesizing || selectedIds.length < 2) return;
    setSynthesizing(true);
    setError(null);
    try {
      const resp = await synthesizeSituationBrief(selectedIds);
      setBriefResp(resp);
    } catch (err) {
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to synthesize situation brief.");
      }
    } finally {
      setSynthesizing(false);
    }
  }

  async function handleCopy() {
    if (!briefResp) return;
    const { brief } = briefResp;
    const md = [
      `# ${brief.title}`,
      `Synthesized from ${briefResp.incident_count} reports`,
      "",
      brief.area_summary,
      "",
      "## Overlapping Facts",
      ...brief.overlapping_facts.map((f) => `- ${f}`),
      "",
      "## Conflicting / Uncertain Details",
      ...brief.conflicting_or_uncertain_details.map((c) => `- ${c}`),
      "",
      "## Shared Missing Information",
      ...brief.shared_missing_information.map((m) => `- ${m}`),
      "",
      "## Recommended Coordinator Steps (Requires Human Action)",
      ...brief.recommended_coordinator_steps.map((s) => `- [ ] ${s.step}`),
      "",
      `> ${brief.safety_notice}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Report Selector */}
      <section className="lg:col-span-5 bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-white">
            Select Reports (2–10)
          </h2>
          <span className="font-mono text-xs text-orange-300">
            {selectedIds.length} selected
          </span>
        </div>

        {loadingList ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
            <Loader2 className="w-4 h-4 animate-spin text-orange-400" aria-hidden="true" />
            Loading saved reports...
          </div>
        ) : incidents.length < 2 ? (
          <div className="rounded-xl bg-[#07090E] border border-white/10 p-4 text-xs text-[#94A3B8] space-y-2">
            <p>At least 2 saved incident reports are needed to synthesize a brief.</p>
            <Link
              href="/report"
              className="inline-block font-semibold text-orange-300 hover:underline"
            >
              Create another report →
            </Link>
          </div>
        ) : (
          <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {incidents.map((item) => {
              const checked = selectedIds.includes(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleId(item.id)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors space-y-1.5 cursor-pointer ${
                      checked
                        ? "bg-orange-500/10 border-orange-500/40"
                        : "bg-[#07090E] border-white/10 hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs text-zinc-400">
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-orange-400" aria-hidden="true" />
                        ) : (
                          <Square className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                        )}
                        INC-{item.id.slice(0, 8).toUpperCase()}
                      </span>
                      <IncidentCategoryBadge type={item.incident_type} />
                    </div>
                    <p className="text-xs text-zinc-200 line-clamp-2">
                      {item.summary}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#64748B]">
                        {item.location_text ?? "No location"}
                      </span>
                      <PrioritySuggestionBadge level={item.urgency_suggestion} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <button
          type="button"
          disabled={synthesizing || selectedIds.length < 2}
          onClick={() => void handleGenerate()}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-sm font-semibold px-5 py-2.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {synthesizing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Synthesizing brief...
            </>
          ) : (
            <>
              <Layers className="w-4 h-4" aria-hidden="true" />
              Generate Situation Brief
            </>
          )}
        </button>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Right: Synthesized Brief Output */}
      <section className="lg:col-span-7 bg-[#0E1118] border border-white/10 rounded-2xl p-6 space-y-5">
        {!briefResp ? (
          <div className="py-12 text-center space-y-2">
            <Layers className="w-8 h-8 text-[#64748B] mx-auto" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-white">
              Coordinator Situation Brief
            </h2>
            <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
              Select 2 or more incident reports on the left to synthesize
              overlapping facts, conflicting details, and shared missing
              information via Gemini.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <span className="font-mono text-xs text-orange-400">
                  SYNTHESIZED FROM {briefResp.incident_count} REPORTS
                </span>
                <h2 className="font-heading text-2xl font-extrabold text-white mt-0.5">
                  {briefResp.brief.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                    Copy Brief
                  </>
                )}
              </button>
            </div>

            <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
              {briefResp.brief.area_summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#07090E] border border-white/10 p-4 space-y-2">
                <h3 className="font-mono text-xs uppercase tracking-wider text-sky-300">
                  Overlapping Facts
                </h3>
                <ul className="space-y-1.5 list-disc list-inside text-xs text-zinc-200">
                  {briefResp.brief.overlapping_facts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-4 space-y-2">
                <h3 className="font-mono text-xs uppercase tracking-wider text-amber-300">
                  Conflicting or Uncertain Details
                </h3>
                <ul className="space-y-1.5 list-disc list-inside text-xs text-zinc-200">
                  {briefResp.brief.conflicting_or_uncertain_details.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl bg-[#07090E] border border-white/10 p-4 space-y-2">
              <h3 className="font-mono text-xs uppercase tracking-wider text-amber-400">
                Shared Missing Information
              </h3>
              <ul className="space-y-1.5 list-disc list-inside text-xs text-zinc-300">
                {briefResp.brief.shared_missing_information.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-[#07090E] border border-white/10 p-4 space-y-2">
              <h3 className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                Recommended Coordinator Steps (Human Action Required)
              </h3>
              <ul className="space-y-1.5 list-disc list-inside text-xs text-zinc-200">
                {briefResp.brief.recommended_coordinator_steps.map((s, idx) => (
                  <li key={idx}>{s.step}</li>
                ))}
              </ul>
            </div>

            <div
              role="note"
              className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 flex items-start gap-2 text-xs text-rose-300"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
              <p>{briefResp.brief.safety_notice}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
