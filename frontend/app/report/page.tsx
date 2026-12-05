import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ReportForm } from "@/components/report-form";

interface ReportPageProps {
  searchParams: Promise<{ sample?: string }>;
}

export default async function ReportPage({ searchParams }: ReportPageProps) {
  const params = await searchParams;

  return (
    <div className="bg-command-glow">
      <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12 space-y-5">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-white rounded-md px-1 py-1 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to overview
          </Link>
        </div>

        <ReportForm initialSampleKey={params.sample} />
      </div>
    </div>
  );
}
