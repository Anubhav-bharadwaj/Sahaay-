import Link from "next/link";
import { Plus } from "lucide-react";
import { IncidentMapExplorer } from "@/components/incident-map-explorer";

export default function MapPage() {
  return (
    <div className="bg-command-glow">
      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
              GEOCODED OVERVIEW
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-white">
              Incident Map
            </h1>
            <p className="text-sm text-[#94A3B8]">
              Displays only incidents with real resolved coordinates — vague
              locations remain unmapped until refined.
            </p>
          </div>

          <Link
            href="/report"
            className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-sm font-semibold px-5 py-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Report an Incident
          </Link>
        </div>

        <IncidentMapExplorer />
      </div>
    </div>
  );
}
