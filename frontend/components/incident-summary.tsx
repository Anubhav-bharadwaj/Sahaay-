"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  HelpCircle,
  History,
  Info,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { formatIncidentBriefMarkdown } from "@/lib/api";
import { ActionChecklist } from "@/components/action-checklist";
import { FollowUpPanel } from "@/components/followup-panel";
import { LocationMatchControl } from "@/components/location-match-control";
import { NearbyFacilitiesPanel } from "@/components/nearby-facilities-panel";
import {
  IncidentCategoryBadge,
  PrioritySuggestionBadge,
  VerificationBadge,
} from "@/components/status-badge";
import { WorkflowStatusControl } from "@/components/workflow-status-control";
import type { IncidentDetailResponse } from "@/lib/types";

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatShortId(id: string): string {
  return `INC-${id.slice(0, 8).toUpperCase()}`;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

interface IncidentSummaryProps {
  incident: IncidentDetailResponse;
  onIncidentUpdated?: (updated: IncidentDetailResponse) => void;
}

export function IncidentSummary({
  incident,
  onIncidentUpdated,
}: IncidentSummaryProps) {
  const [copied, setCopied] = useState<boolean>(false);
  const { analysis } = incident;

  async function handleCopyBrief() {
    try {
      await navigator.clipboard.writeText(formatIncidentBriefMarkdown(incident));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Summary, Reported Facts vs AI Interpretation, Missing Info + Follow-Up, Checklist, Revisions, Original Input */}
      <div className="lg:col-span-8 space-y-6">
        {/* 1. Incident Summary */}
        <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <IncidentCategoryBadge type={analysis.incident_type} />
              <span className="font-mono text-xs text-zinc-400 bg-white/5 border border-white/10 px-2.5 py-0.5 rounded-full">
                {formatShortId(incident.id)}
              </span>
              {incident.revisions.length > 1 && (
                <span className="font-mono text-xs text-orange-300 bg-orange-500/10 border border-orange-500/25 px-2.5 py-0.5 rounded-full">
                  v{incident.revisions.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-[#94A3B8]">
                {formatTimestamp(incident.created_at)}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyBrief()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-1 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    Copied brief
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                    Copy Brief
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
              Incident Summary
            </h1>
            <p className="text-base text-zinc-200 leading-relaxed">
              {analysis.summary}
            </p>
          </div>
        </section>

        {/* 2. Reported Facts vs AI Interpretation */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-[#0E1118] border border-white/10 border-t-2 border-t-sky-400/70 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-400" aria-hidden="true" />
                What was reported
              </h2>
              <span className="font-mono text-[11px] font-medium text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                USER REPORTED
              </span>
            </div>

            {analysis.reported_facts.length > 0 ? (
              <ul className="space-y-2 list-disc list-inside text-sm text-zinc-200">
                {analysis.reported_facts.map((item, idx) => (
                  <li key={idx}>{item.fact}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#94A3B8]">
                No discrete user-reported facts were extracted.
              </p>
            )}

            <div className="pt-3 border-t border-white/10 space-y-2 text-sm">
              <div className="flex items-start gap-2">
                <Users
                  className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <span className="font-semibold text-white">
                    People affected:{" "}
                  </span>
                  <span className="text-zinc-300">
                    {analysis.people_affected.count !== null
                      ? analysis.people_affected.count
                      : "Count unknown / not reported"}
                  </span>
                  {analysis.people_affected.vulnerable_groups_reported.length >
                    0 && (
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Vulnerable groups noted:{" "}
                      {analysis.people_affected.vulnerable_groups_reported.join(
                        ", "
                      )}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-[#0E1118] border border-white/10 border-t-2 border-t-amber-400/70 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" aria-hidden="true" />
                AI interpretation
              </h2>
              <span className="font-mono text-[11px] font-medium text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                INFERRED
              </span>
            </div>

            {analysis.inferred_observations.length > 0 ? (
              <ul className="space-y-2.5">
                {analysis.inferred_observations.map((obs, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl bg-[#07090E] border border-white/10 p-3 text-sm text-zinc-200 flex items-start justify-between gap-3"
                  >
                    <span>{obs.observation}</span>
                    <span className="font-mono text-[11px] uppercase tracking-wide text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded whitespace-nowrap">
                      {obs.confidence}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#94A3B8]">
                No cautious inferences recorded.
              </p>
            )}
          </section>
        </div>

        {/* 3. Missing Information Callout + Interactive Follow-Up Refinement */}
        <section className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="font-heading text-lg font-bold text-amber-300 flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-amber-400" aria-hidden="true" />
            Missing information
          </h2>
          {analysis.missing_information.length > 0 ? (
            <ul className="space-y-2">
              {analysis.missing_information.map((question, idx) => (
                <li
                  key={idx}
                  className="rounded-xl bg-[#07090E]/90 border border-amber-500/20 px-3.5 py-2.5 text-sm text-zinc-200 flex items-start gap-2.5"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5 text-amber-400"
                    aria-hidden="true"
                  />
                  <span>{question}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-amber-200/80">
              No missing-information questions flagged.
            </p>
          )}

          {onIncidentUpdated && (
            <FollowUpPanel
              incidentId={incident.id}
              currentLocationText={incident.location_text}
              onIncidentUpdated={onIncidentUpdated}
            />
          )}
        </section>

        {/* 4. Persisted Recommended Next Steps Checklist */}
        <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="font-heading text-lg font-bold text-white">
            Recommended next steps
          </h2>
          <ActionChecklist
            incidentId={incident.id}
            steps={analysis.recommended_next_steps}
            actionItems={incident.action_items}
            onActionItemsUpdated={(items) => {
              onIncidentUpdated?.({ ...incident, action_items: items });
            }}
          />
        </section>

        {/* 5. Revision Trail (if follow-ups exist) */}
        {incident.revisions.length > 0 && (
          <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
            <h2 className="font-heading text-base font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-orange-400" aria-hidden="true" />
              Dossier Revision Trail
            </h2>
            <ul className="space-y-2">
              {incident.revisions.map((rev) => (
                <li
                  key={rev.id}
                  className="rounded-xl bg-[#07090E] border border-white/10 p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-orange-300">
                      v{rev.version}
                      {rev.version === 1 ? " · Initial report" : " · Follow-up update"}
                    </span>
                    <span className="font-mono text-[#64748B]">
                      {formatTimestamp(rev.created_at)}
                    </span>
                  </div>
                  {rev.followup_text && (
                    <p className="text-zinc-300">
                      <strong className="text-white">Added detail:</strong>{" "}
                      {rev.followup_text}
                    </p>
                  )}
                  <p className="text-[#94A3B8]">{rev.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 6. Original Input & Attachments */}
        <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="font-heading text-lg font-bold text-white">
            Original input
          </h2>
          <blockquote className="rounded-xl bg-[#07090E] border border-white/10 p-4 text-sm text-zinc-300 whitespace-pre-wrap break-words">
            {incident.raw_text}
          </blockquote>
          <div className="text-xs text-[#94A3B8] flex flex-col gap-2 pt-1">
            <span>
              <strong className="text-zinc-300">Submitted location text:</strong>{" "}
              {incident.location_text ?? "None provided"}
            </span>
            <div>
              <strong className="text-zinc-300">Attachments:</strong>{" "}
              {incident.evidence.length > 0 ? (
                <ul className="mt-1.5 space-y-1">
                  {incident.evidence.map((ev) => (
                    <li
                      key={ev.id}
                      className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-[#07090E] border border-white/10 px-2.5 py-1 text-xs text-zinc-200"
                    >
                      <span className="font-medium break-words">
                        {ev.file_name}
                      </span>
                      <span className="font-mono text-[#94A3B8]">
                        ({ev.mime_type})
                      </span>
                      {ev.storage_path === "analyzed-in-memory://not-retained" && (
                        <span className="text-emerald-400 font-medium">
                          Analyzed in memory · raw image not retained on disk
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                "None"
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: AI Priority Suggestion, Verification & Weather Panel, Map & Nearby Facilities, Workflow Status */}
      <aside className="lg:col-span-4 space-y-6">
        <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3.5">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-orange-400">
              AI Suggestion — Not Official
            </span>
            <h2 className="font-heading text-base font-bold text-white">
              Priority Assessment
            </h2>
          </div>

          <PrioritySuggestionBadge level={analysis.urgency.suggestion} />

          <div className="rounded-xl bg-[#07090E] border border-white/10 p-3 text-sm text-zinc-300">
            {analysis.urgency.rationale}
          </div>

          <div
            role="note"
            className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 flex items-start gap-2 text-xs text-rose-300"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
            <p>{analysis.safety_notice}</p>
          </div>
        </section>

        <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-white flex items-center gap-2">
              <Info className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              Verification &amp; Weather
            </h2>
            <VerificationBadge status={analysis.verification_status} />
          </div>

          {incident.verification_sources.length > 0 ? (
            <ul className="space-y-2.5">
              {incident.verification_sources.map((src) => (
                <li
                  key={src.id}
                  className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-sm space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {src.provider}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-300">
                      {formatTimestamp(src.retrieved_at)}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-200 break-words">
                    {src.result_summary}
                  </p>
                  {src.source_url && isSafeHttpUrl(src.source_url) && (
                    <a
                      href={src.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:underline"
                    >
                      Provider reference
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl bg-[#07090E] border border-white/10 p-3 text-xs text-[#94A3B8] space-y-1">
              <p className="font-semibold text-white">Not checked</p>
              <p>
                No external weather provider matched yet or the reported location
                was too vague to resolve safely. Refine location below with a
                city/locality to run weather &amp; geocoding.
              </p>
            </div>
          )}

          <div className="pt-3 border-t border-white/10 text-sm">
            <LocationMatchControl
              incidentId={incident.id}
              initialLocation={analysis.location}
              fallbackLocationText={incident.location_text}
              onLocationUpdated={onIncidentUpdated}
            />
          </div>
        </section>

        <NearbyFacilitiesPanel
          incidentId={incident.id}
          latitude={analysis.location.latitude}
          longitude={analysis.location.longitude}
          locationLabel={analysis.location.reported_text ?? incident.location_text}
        />

        <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
          <h2 className="font-heading text-base font-bold text-white">
            Workflow Status
          </h2>
          <WorkflowStatusControl
            incidentId={incident.id}
            initialStatus={incident.status}
            onStatusUpdated={(newStatus) => {
              onIncidentUpdated?.({ ...incident, status: newStatus });
            }}
          />
        </section>
      </aside>
    </div>
  );
}
