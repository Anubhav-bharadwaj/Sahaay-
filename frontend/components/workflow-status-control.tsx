"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiRequestError, updateIncidentStatus } from "@/lib/api";
import { WorkflowStatusBadge } from "@/components/status-badge";
import type { WorkflowStatus } from "@/lib/types";

const STATUS_OPTIONS: readonly { value: WorkflowStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "under_review", label: "Under review" },
  { value: "action_noted", label: "Action noted" },
  { value: "resolved", label: "Resolved (demo)" },
];

interface WorkflowStatusControlProps {
  incidentId: string;
  initialStatus: WorkflowStatus;
  onStatusUpdated?: (newStatus: WorkflowStatus) => void;
}

export function WorkflowStatusControl({
  incidentId,
  initialStatus,
  onStatusUpdated,
}: WorkflowStatusControlProps) {
  const [status, setStatus] = useState<WorkflowStatus>(initialStatus);
  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(nextStatus: WorkflowStatus) {
    if (saving || nextStatus === status) return;
    setSaving(true);
    setFeedback(null);
    setError(null);

    try {
      const updated = await updateIncidentStatus(incidentId, nextStatus);
      setStatus(updated.status);
      onStatusUpdated?.(updated.status);
      const label =
        STATUS_OPTIONS.find((opt) => opt.value === updated.status)?.label ??
        updated.status;
      setFeedback(`Demo workflow status updated to ${label}.`);
    } catch (err) {
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Could not update workflow status.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <WorkflowStatusBadge status={status} />
        <span className="font-mono text-[11px] text-[#64748B]">
          Demo workflow only
        </span>
      </div>

      <div className="flex items-center gap-2">
        <label
          htmlFor="workflow-status-select"
          className="text-xs font-medium text-[#94A3B8]"
        >
          Update:
        </label>
        <select
          id="workflow-status-select"
          value={status}
          disabled={saving}
          onChange={(event) => {
            void handleChange(event.target.value as WorkflowStatus);
          }}
          className="flex-1 min-h-[42px] rounded-xl border border-white/15 bg-[#07090E] px-3 py-1.5 text-sm font-medium text-white cursor-pointer focus:outline-none focus:border-orange-500/60 disabled:opacity-60"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value} className="bg-[#0E1118]">
              {option.label}
            </option>
          ))}
        </select>
        {saving && (
          <Loader2
            className="w-4 h-4 animate-spin text-orange-400"
            aria-hidden="true"
          />
        )}
      </div>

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
  );
}
