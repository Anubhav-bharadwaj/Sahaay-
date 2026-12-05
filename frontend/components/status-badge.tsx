import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  ShieldCheck,
  ShieldQuestion,
  Tag,
} from "lucide-react";
import type {
  IncidentType,
  UrgencyLevel,
  VerificationStatus,
  WorkflowStatus,
} from "@/lib/types";

const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  flood: "Flood",
  road_accident: "Road accident",
  fire: "Fire",
  medical_concern: "Medical concern",
  infrastructure: "Infrastructure",
  other: "Other",
  unknown: "Unknown",
};

const WORKFLOW_STATUS_CONFIG: Record<
  WorkflowStatus,
  { label: string; classes: string }
> = {
  new: {
    label: "New",
    classes: "bg-white/5 text-slate-200 border-white/15",
  },
  under_review: {
    label: "Under review",
    classes: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  action_noted: {
    label: "Action noted",
    classes: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  resolved: {
    label: "Resolved (demo)",
    classes: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
};

export function IncidentCategoryBadge({ type }: { type: IncidentType }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-white/5 text-slate-200 border border-white/15">
      <Tag className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
      {INCIDENT_TYPE_LABELS[type] ?? "Unknown"}
    </span>
  );
}

export function PrioritySuggestionBadge({ level }: { level: UrgencyLevel }) {
  if (level === "high") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        AI Priority: High (suggested)
      </span>
    );
  }
  if (level === "medium") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        AI Priority: Medium (suggested)
      </span>
    );
  }
  if (level === "low") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        AI Priority: Low (suggested)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-white/5 text-slate-400 border border-white/10">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      AI Priority: Unknown
    </span>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === "externally_checked") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        External source checked
      </span>
    );
  }
  if (status === "unavailable") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Verification unavailable
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
      <ShieldQuestion className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Not checked
    </span>
  );
}

export function WorkflowStatusBadge({ status }: { status: WorkflowStatus }) {
  const cfg = WORKFLOW_STATUS_CONFIG[status] ?? WORKFLOW_STATUS_CONFIG.new;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-2.5 py-1 rounded-full border ${cfg.classes}`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
