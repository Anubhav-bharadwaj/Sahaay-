import { SituationBriefBuilder } from "@/components/situation-brief-builder";

interface BriefPageProps {
  searchParams: Promise<{ ids?: string }>;
}

export default async function BriefPage({ searchParams }: BriefPageProps) {
  const params = await searchParams;
  const initialIds = params.ids
    ? params.ids
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10)
    : [];

  return (
    <div className="bg-command-glow">
      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-6">
        <div className="space-y-1">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
            COORDINATOR SYNTHESIS
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-white">
            Area Situation Brief
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Combine multiple incident dossiers to surface overlapping facts,
            conflicting details, and shared verification gaps.
          </p>
        </div>

        <SituationBriefBuilder initialIds={initialIds} />
      </div>
    </div>
  );
}
