"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  ClipboardList,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Square,
  X,
} from "lucide-react";
import { ApiRequestError, listIncidents } from "@/lib/api";
import {
  IncidentCategoryBadge,
  PrioritySuggestionBadge,
  VerificationBadge,
  WorkflowStatusBadge,
} from "@/components/status-badge";
import type {
  IncidentListResponse,
  IncidentType,
  UrgencyLevel,
  VerificationStatus,
  WorkflowStatus,
} from "@/lib/types";

function formatShortDate(isoString: string): string {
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

export function IncidentsDashboard() {
  const [data, setData] = useState<IncidentListResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<IncidentType | "">("");
  const [priorityFilter, setPriorityFilter] = useState<UrgencyLevel | "">("");
  const [verificationFilter, setVerificationFilter] = useState<VerificationStatus | "">("");
  const [statusFilter, setStatusFilter] = useState<WorkflowStatus | "">("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const loadHistory = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const response = await listIncidents(
          {
            limit: 50,
            offset: 0,
            incident_type: categoryFilter,
            urgency: priorityFilter,
            verification_status: verificationFilter,
            status: statusFilter,
            q: searchQuery,
          },
          signal
        );
        setData(response);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof ApiRequestError || err instanceof Error) {
          setError(err.message);
        } else {
          setError("Unable to load saved incidents.");
        }
      } finally {
        setLoading(false);
      }
    },
    [
      categoryFilter,
      priorityFilter,
      verificationFilter,
      statusFilter,
      searchQuery,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void loadHistory(controller.signal);
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadHistory]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function clearFilters() {
    setSearchQuery("");
    setCategoryFilter("");
    setPriorityFilter("");
    setVerificationFilter("");
    setStatusFilter("");
  }

  const hasFilters = Boolean(
    searchQuery.trim() ||
      categoryFilter ||
      priorityFilter ||
      verificationFilter ||
      statusFilter
  );

  const metrics = data?.metrics ?? {
    total_reports: 0,
    high_priority_suggestions: 0,
    awaiting_review: 0,
  };
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      {/* 3 Dark-Glass KPI Metric Cards strictly from stored records */}
      <section
        aria-label="Stored incident metrics"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-[#94A3B8]">
            Total reports
          </p>
          <p className="font-heading text-3xl font-extrabold text-white mt-1.5">
            {metrics.total_reports}
          </p>
        </div>

        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-[#94A3B8]">
            High-priority suggestions
          </p>
          <p className="font-heading text-3xl font-extrabold text-rose-400 mt-1.5">
            {metrics.high_priority_suggestions}
          </p>
        </div>

        <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-[#94A3B8]">
            Awaiting review
          </p>
          <p className="font-heading text-3xl font-extrabold text-amber-400 mt-1.5">
            {metrics.awaiting_review}
          </p>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section
        aria-label="Filter incidents"
        className="bg-[#0E1118] border border-white/10 rounded-2xl p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-1">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search summary or location..."
              aria-label="Search incidents"
              className="w-full min-h-[40px] rounded-xl border border-white/15 bg-[#07090E] pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/60"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as IncidentType | "")}
            className="min-h-[40px] rounded-xl border border-white/15 bg-[#07090E] px-3 py-1.5 text-sm text-white focus:outline-none focus:border-orange-500/60"
          >
            <option value="">All categories</option>
            <option value="flood">Flood</option>
            <option value="road_accident">Road accident</option>
            <option value="fire">Fire</option>
            <option value="medical_concern">Medical concern</option>
            <option value="infrastructure">Infrastructure</option>
            <option value="other">Other</option>
            <option value="unknown">Unknown</option>
          </select>

          <select
            aria-label="Filter by AI priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as UrgencyLevel | "")}
            className="min-h-[40px] rounded-xl border border-white/15 bg-[#07090E] px-3 py-1.5 text-sm text-white focus:outline-none focus:border-orange-500/60"
          >
            <option value="">All priorities</option>
            <option value="high">High (suggested)</option>
            <option value="medium">Medium (suggested)</option>
            <option value="low">Low (suggested)</option>
            <option value="unknown">Unknown</option>
          </select>

          <select
            aria-label="Filter by verification status"
            value={verificationFilter}
            onChange={(e) =>
              setVerificationFilter(e.target.value as VerificationStatus | "")
            }
            className="min-h-[40px] rounded-xl border border-white/15 bg-[#07090E] px-3 py-1.5 text-sm text-white focus:outline-none focus:border-orange-500/60"
          >
            <option value="">All verification</option>
            <option value="externally_checked">External source checked</option>
            <option value="not_checked">Not checked</option>
            <option value="unavailable">Unavailable</option>
          </select>

          <select
            aria-label="Filter by workflow status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as WorkflowStatus | "")}
            className="min-h-[40px] rounded-xl border border-white/15 bg-[#07090E] px-3 py-1.5 text-sm text-white focus:outline-none focus:border-orange-500/60"
          >
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="under_review">Under review</option>
            <option value="action_noted">Action noted</option>
            <option value="resolved">Resolved (demo)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-orange-300 hover:text-orange-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Clear filters
              </button>
            )}
            <span className="font-mono text-xs text-[#64748B]">
              {data ? `${data.total} matching report${data.total === 1 ? "" : "s"}` : ""}
            </span>
          </div>

          {selectedIds.length >= 2 ? (
            <Link
              href={`/brief?ids=${encodeURIComponent(selectedIds.slice(0, 10).join(","))}`}
              className="min-h-[38px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-xs font-semibold px-4 py-1.5 transition-colors"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              Synthesize Brief ({Math.min(selectedIds.length, 10)} selected)
            </Link>
          ) : (
            <span className="text-xs text-[#64748B]">
              Select 2+ incidents to synthesize a Coordinator Brief
            </span>
          )}
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="bg-[#0E1118] border border-rose-500/30 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-rose-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="font-heading text-base font-bold text-white">
                Could not load incident history
              </h2>
              <p className="text-sm text-[#94A3B8]">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-sm font-semibold px-5 py-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : loading ? (
        <div
          role="status"
          className="bg-[#0E1118] border border-white/10 rounded-2xl p-8 flex items-center justify-center gap-3 text-[#94A3B8]"
        >
          <Loader2 className="w-5 h-5 animate-spin text-orange-400" aria-hidden="true" />
          <span className="text-sm font-medium">Loading incident history...</span>
        </div>
      ) : items.length === 0 ? (
        <section className="bg-[#0E1118] border border-white/10 rounded-2xl p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-[#94A3B8]" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-heading text-lg font-bold text-white">
              {hasFilters
                ? "No reports match the current filters"
                : "No incident reports saved yet"}
            </h2>
            <p className="text-sm text-[#94A3B8]">
              {hasFilters
                ? "Try clearing one or more filters to view all saved reports."
                : "Create your first report in plain language or try a one-click sample scenario."}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-sm font-semibold px-5 py-2.5 cursor-pointer"
              >
                Clear filters
              </button>
            ) : (
              <>
                <Link
                  href="/report"
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-sm font-semibold px-5 py-2.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Create first report
                </Link>
                <Link
                  href="/report?sample=flood"
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-white text-sm font-medium px-5 py-2.5"
                >
                  Explore flood sample
                </Link>
              </>
            )}
          </div>
        </section>
      ) : (
        <section className="bg-[#0E1118] border border-white/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-white">
              Recent incidents
            </h2>
            <span className="font-mono text-xs text-[#64748B]">
              Newest first · {items.length} shown
            </span>
          </div>

          {/* Desktop Scannable Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  <th scope="col" className="py-3 px-4 w-10">
                    <span className="sr-only">Select for brief</span>
                  </th>
                  <th scope="col" className="py-3 px-4">Report</th>
                  <th scope="col" className="py-3 px-4">Category &amp; Priority</th>
                  <th scope="col" className="py-3 px-4">Verification &amp; Status</th>
                  <th scope="col" className="py-3 px-4">Reported At</th>
                  <th scope="col" className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {items.map((item) => {
                  const isSelected = selectedIdSet.has(item.id);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-4 px-4 align-top">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          aria-label={`Select ${formatShortId(item.id)} for situation brief`}
                          onClick={() => toggleSelect(item.id)}
                          className="p-1 rounded hover:bg-white/10 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-orange-400" aria-hidden="true" />
                          ) : (
                            <Square className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                          )}
                        </button>
                      </td>
                      <td className="py-4 px-4 align-top max-w-md">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-zinc-400">
                              {formatShortId(item.id)}
                            </span>
                            {item.location_text && (
                              <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                                <MapPin className="w-3 h-3 shrink-0 text-orange-400" aria-hidden="true" />
                                {item.location_text}
                              </span>
                            )}
                          </div>
                          <p className="font-medium text-[#F8FAFC] line-clamp-2">
                            {item.summary}
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <IncidentCategoryBadge type={item.incident_type} />
                          <PrioritySuggestionBadge level={item.urgency_suggestion} />
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <VerificationBadge status={item.verification_status} />
                          <WorkflowStatusBadge status={item.status} />
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <span className="font-mono text-xs text-[#94A3B8] whitespace-nowrap">
                          {formatShortDate(item.created_at)}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top text-right">
                        <Link
                          href={`/incidents/${item.id}`}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-white hover:text-orange-300 whitespace-nowrap rounded px-2 py-1 transition-colors"
                        >
                          Open
                          <ArrowRight className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <ul className="divide-y divide-white/10 md:hidden">
            {items.map((item) => {
              const isSelected = selectedIdSet.has(item.id);
              return (
                <li key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      aria-label={`Select ${formatShortId(item.id)} for situation brief`}
                      onClick={() => toggleSelect(item.id)}
                      className="inline-flex items-center gap-2 font-mono text-xs text-zinc-400 cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-orange-400" aria-hidden="true" />
                      ) : (
                        <Square className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                      )}
                      {formatShortId(item.id)}
                    </button>
                    <span className="font-mono text-xs text-[#94A3B8]">
                      {formatShortDate(item.created_at)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <IncidentCategoryBadge type={item.incident_type} />
                    <PrioritySuggestionBadge level={item.urgency_suggestion} />
                    <VerificationBadge status={item.verification_status} />
                    <WorkflowStatusBadge status={item.status} />
                  </div>

                  <p className="text-sm font-medium text-[#F8FAFC]">
                    {item.summary}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                    <span className="truncate">
                      <strong className="text-zinc-300">Location:</strong>{" "}
                      {item.location_text ?? "Not provided"}
                    </span>
                    <Link
                      href={`/incidents/${item.id}`}
                      className="inline-flex items-center gap-1 font-semibold text-orange-300 shrink-0"
                    >
                      Open
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
