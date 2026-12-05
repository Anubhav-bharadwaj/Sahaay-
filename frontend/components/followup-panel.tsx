"use client";

import { useState } from "react";
import { Loader2, MessageSquarePlus, Send } from "lucide-react";
import { ApiRequestError, submitFollowUp } from "@/lib/api";
import type { IncidentDetailResponse } from "@/lib/types";

interface FollowUpPanelProps {
  incidentId: string;
  currentLocationText: string | null;
  onIncidentUpdated: (updated: IncidentDetailResponse) => void;
}

export function FollowUpPanel({
  incidentId,
  currentLocationText,
  onIncidentUpdated,
}: FollowUpPanelProps) {
  const [open, setOpen] = useState<boolean>(false);
  const [followupText, setFollowupText] = useState<string>("");
  const [locationText, setLocationText] = useState<string>(
    currentLocationText ?? ""
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = followupText.trim();
    if (trimmed.length < 3) {
      setError("Please enter at least 3 characters of follow-up information.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await submitFollowUp(incidentId, {
        followup_text: trimmed,
        location_text: locationText.trim() || undefined,
      });
      setFollowupText("");
      setOpen(false);
      setFeedback(
        `Dossier updated to v${updated.revisions.length || 2} with follow-up details.`
      );
      onIncidentUpdated(updated);
    } catch (err) {
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to submit follow-up update.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="pt-2 space-y-2.5">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setError(null);
            }}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-xs font-semibold px-4 py-2 transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
            Answer missing questions / Add update
          </button>
          {feedback && (
            <span role="status" className="text-xs text-emerald-400">
              {feedback}
            </span>
          )}
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl bg-[#07090E] border border-amber-500/30 p-4 space-y-3"
        >
          <div className="space-y-1">
            <label
              htmlFor="followup-text"
              className="block text-xs font-semibold text-white"
            >
              Follow-up details (answers to missing questions)
            </label>
            <textarea
              id="followup-text"
              rows={3}
              maxLength={2000}
              disabled={submitting}
              value={followupText}
              onChange={(e) => setFollowupText(e.target.value)}
              placeholder="Example: The exact street is MG Road near Metro Pillar 42, Bengaluru. Nobody is trapped."
              className="w-full rounded-lg border border-white/15 bg-[#0E1118] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/60"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="followup-location"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Updated location (optional — city/locality enables weather &amp; map)
            </label>
            <input
              id="followup-location"
              type="text"
              maxLength={300}
              disabled={submitting}
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="e.g., MG Road, Bengaluru"
              className="w-full min-h-[38px] rounded-lg border border-white/15 bg-[#0E1118] px-3 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/60"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-xs font-semibold px-4 py-1.5 cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Re-analyzing...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  Update dossier
                </>
              )}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              className="min-h-[38px] rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-300 px-3.5 py-1.5 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
