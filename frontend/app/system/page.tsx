import { SystemStatusView } from "@/components/system-status-view";

export default function SystemPage() {
  return (
    <div className="bg-command-glow">
      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-6">
        <div className="space-y-1">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
            TRANSPARENCY &amp; READINESS
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-white">
            System Readiness &amp; Safety
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Live server-side configuration status (boolean readiness only; no
            secrets exposed) and enforced safety invariants.
          </p>
        </div>

        <SystemStatusView />
      </div>
    </div>
  );
}
