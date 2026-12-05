import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { IncidentDetailView } from "@/components/incident-detail-view";

interface IncidentDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function IncidentDetailPage({
  params,
}: IncidentDetailPageProps) {
  const { id } = await params;

  return (
    <div className="bg-command-glow">
      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/incidents"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-white rounded-md px-1 py-1 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to incident history
          </Link>

          <Link
            href="/report"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-300 hover:text-orange-200 rounded-md px-1 py-1 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Submit another report
          </Link>
        </div>

        <IncidentDetailView incidentId={id} />
      </div>
    </div>
  );
}
