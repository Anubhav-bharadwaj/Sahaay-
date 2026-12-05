"use client";

import { useEffect, useState } from "react";
import { CheckSquare, Loader2, Square } from "lucide-react";
import { ApiRequestError, updateActionItemStatus } from "@/lib/api";
import type { ActionItemRecord, RecommendedNextStep } from "@/lib/types";

interface ActionChecklistProps {
  incidentId?: string;
  steps: RecommendedNextStep[];
  actionItems?: ActionItemRecord[];
  onActionItemsUpdated?: (items: ActionItemRecord[]) => void;
}

export function ActionChecklist({
  incidentId,
  steps,
  actionItems,
  onActionItemsUpdated,
}: ActionChecklistProps) {
  const [persistedItems, setPersistedItems] = useState<ActionItemRecord[]>(
    actionItems ?? []
  );
  const [localChecked, setLocalChecked] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPersistedItems(actionItems ?? []);
  }, [actionItems]);

  const usePersisted = Boolean(incidentId && persistedItems.length > 0);
  const items = usePersisted
    ? persistedItems.map((item) => ({
        id: item.id,
        label: item.description,
        isChecked: item.status === "completed",
        requiresHumanAction: item.requires_human_action,
      }))
    : steps.map((step, index) => ({
        id: `step-${index}`,
        label: step.step,
        isChecked: Boolean(localChecked[`step-${index}`]),
        requiresHumanAction: step.requires_human_action,
      }));

  async function toggleItem(id: string, currentlyChecked: boolean) {
    setError(null);
    if (!usePersisted || !incidentId) {
      setLocalChecked((prev) => ({ ...prev, [id]: !currentlyChecked }));
      return;
    }

    if (savingId === id) return;
    const nextStatus = currentlyChecked ? "pending" : "completed";
    setSavingId(id);

    try {
      const updatedRecord = await updateActionItemStatus(
        incidentId,
        id,
        nextStatus
      );
      const nextList = persistedItems.map((item) =>
        item.id === id ? updatedRecord : item
      );
      setPersistedItems(nextList);
      onActionItemsUpdated?.(nextList);
    } catch (err) {
      if (err instanceof ApiRequestError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Could not save checklist update.");
      }
    } finally {
      setSavingId(null);
    }
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-[#94A3B8]">
        No recommended next steps were generated for this report.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-[#94A3B8]">
        Non-destructive coordination checklist — no actions are executed
        automatically. Human review is required before taking any step.
      </p>
      {error && (
        <p role="alert" className="text-xs text-rose-400">
          {error}
        </p>
      )}
      <ul className="space-y-2">
        {items.map((item) => {
          const isSaving = savingId === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={item.isChecked}
                disabled={isSaving}
                onClick={() => void toggleItem(item.id, item.isChecked)}
                className={`w-full min-h-[44px] flex items-start gap-3 text-left rounded-xl border px-3.5 py-2.5 transition-colors cursor-pointer disabled:opacity-70 ${
                  item.isChecked
                    ? "bg-emerald-500/10 border-emerald-500/25 text-zinc-300"
                    : "bg-[#07090E] border-white/10 text-[#F8FAFC] hover:border-orange-500/40"
                }`}
              >
                {isSaving ? (
                  <Loader2
                    className="w-4 h-4 animate-spin text-orange-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : item.isChecked ? (
                  <CheckSquare
                    className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`text-sm flex-1 ${
                    item.isChecked ? "line-through text-[#64748B]" : ""
                  }`}
                >
                  {item.label}
                </span>
                {item.requiresHumanAction && (
                  <span className="font-mono text-[11px] whitespace-nowrap text-[#94A3B8] bg-white/5 border border-white/10 px-2 py-0.5 rounded">
                    Human action
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
