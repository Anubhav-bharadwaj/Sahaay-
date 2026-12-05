import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Check,
  ChevronRight,
  CloudSun,
  FileSpreadsheet,
  Hospital,
  MapPin,
  MessageSquarePlus,
  ShieldCheck,
  Trees,
  Waves,
} from "lucide-react";
import { ApiHealthBadge } from "@/components/api-health-badge";
import { LandingBeforeAfter } from "@/components/landing-before-after";
import { LandingHowItWorks } from "@/components/landing-how-it-works";

const ENGINE_BULLETS = [
  {
    label: "Reported Facts",
    detail:
      "Grounded strictly in user-provided statements without inventing casualty counts or street names.",
  },
  {
    label: "AI Interpretations",
    detail:
      "Cautious reasoning tagged with confidence levels and explicitly marked as non-official.",
  },
  {
    label: "External Weather/Location Verification",
    detail:
      "Real geocoding & OpenWeatherMap lookups with timestamps — or honest \"Not checked\" status.",
  },
];

const FEATURE_SHOWCASE = [
  {
    id: "provenance",
    badge: "EPISTEMIC PROVENANCE",
    title: "Strict Fact vs. Inference Split",
    description:
      "Every extracted field separates verbatim citizen testimony from cautious AI reasoning and open gaps so assumptions never look like verified facts.",
    href: "/report?sample=flood",
    cta: "Try extraction",
    icon: ShieldCheck,
    accent: "text-sky-300 bg-sky-500/10 border-sky-500/20",
    span: "md:col-span-6 lg:col-span-4",
  },
  {
    id: "map-honesty",
    badge: "REAL PINS ONLY",
    title: "Verified Geocoded Incident Map",
    description:
      "Plots only incidents with resolved coordinates on OpenStreetMap. Vague localities stay in an Unmapped queue with 1-click location refinement.",
    href: "/map",
    cta: "Open incident map",
    icon: MapPin,
    accent: "text-orange-300 bg-orange-500/10 border-orange-500/20",
    span: "md:col-span-6 lg:col-span-4",
  },
  {
    id: "weather",
    badge: "OPENWEATHERMAP",
    title: "Live Weather & Locality Context",
    description:
      "Enriches confirmed locations with timestamped weather conditions and coordinates, or transparently displays \"Not checked\" when offline or vague.",
    href: "/system",
    cta: "Check integrations",
    icon: CloudSun,
    accent: "text-emerald-300 bg-emerald-500/10 border-emerald-500/20",
    span: "md:col-span-6 lg:col-span-4",
  },
  {
    id: "facilities",
    badge: "OVERPASS DIRECTORY",
    title: "Nearby Hospitals, Police & Fire",
    description:
      "For every mapped incident, SAHAAY queries OpenStreetMap Overpass around the exact pin to surface real nearby emergency facilities.",
    href: "/incidents",
    cta: "Inspect incident dossiers",
    icon: Hospital,
    accent: "text-rose-300 bg-rose-500/10 border-rose-500/20",
    span: "md:col-span-6 lg:col-span-4",
  },
  {
    id: "followup",
    badge: "HUMAN-IN-THE-LOOP",
    title: "Follow-Up & Location Refinement",
    description:
      "Close missing-information gaps as ground updates arrive, preserve revision history, and track human action items cleanly.",
    href: "/incidents",
    cta: "View incident history",
    icon: MessageSquarePlus,
    accent: "text-amber-300 bg-amber-500/10 border-amber-500/20",
    span: "md:col-span-6 lg:col-span-4",
  },
  {
    id: "briefs",
    badge: "COORDINATOR EXPORT",
    title: "Multi-Incident Situation Briefs",
    description:
      "Compile multiple recent incidents into a single Markdown-formatted situational summary ready for community coordinators and handoffs.",
    href: "/brief",
    cta: "Build situation brief",
    icon: FileSpreadsheet,
    accent: "text-zinc-200 bg-white/10 border-white/20",
    span: "md:col-span-6 lg:col-span-4",
  },
];

export default function HomePage() {
  return (
    <div className="bg-[#07090E]">
      {/* Centered Hero Section with subtle warm top radial glow */}
      <section className="relative bg-command-glow border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 pt-14 pb-16 sm:pt-20 sm:pb-24 space-y-12">
          <div className="text-center space-y-6">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span className="inline-flex items-center gap-2 bg-orange-500/10 border border-orange-500/25 text-orange-300 text-xs font-medium px-3.5 py-1 rounded-full">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-orange-400"
                  aria-hidden="true"
                />
                Gemini-Powered Incident Intelligence
              </span>
              <ApiHealthBadge />
            </div>

            <h1 className="font-heading text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.06] text-white">
              <span className="block">From Scattered Reports</span>
              <span className="block bg-gradient-to-r from-orange-400 via-rose-400 to-rose-500 bg-clip-text text-transparent">
                to Coordinated Action.
              </span>
            </h1>

            <p className="text-zinc-400 text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
              Describe a local emergency in your own words. SAHAAY organizes
              messy text and photos, separates reported facts from AI
              inferences, and highlights safe next steps.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <Link
                href="/report"
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 font-semibold px-7 py-3 text-sm sm:text-base transition-colors"
              >
                Report an Incident
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                href="/report?sample=flood"
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full bg-white/5 border border-white/15 text-white hover:bg-white/10 font-medium px-6 py-3 text-sm sm:text-base transition-colors"
              >
                Try Sample Flood Report
                <ChevronRight
                  className="w-4 h-4 text-zinc-400"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Hero Command-Window Preview */}
          <div
            aria-label="Preview of structured incident dossier output"
            className="bg-[#0E1118]/90 border border-white/10 rounded-2xl shadow-[0_0_50px_-12px_rgba(249,115,22,0.18)] overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-3 bg-white/[0.02] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2 h-2 rounded-full bg-orange-400"
                  aria-hidden="true"
                />
                <span className="font-mono text-xs tracking-wider text-zinc-300 uppercase">
                  SAHAAY INCIDENT DOSSIER
                </span>
              </div>
              <span className="font-mono text-xs text-zinc-400 bg-white/5 border border-white/10 px-2.5 py-0.5 rounded">
                INC-SAMPLE • FLOOD
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/10">
              <div className="md:col-span-5 p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
                    Raw Citizen Input
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded">
                    Text + Photo
                  </span>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  &ldquo;Water entering houses near main market, elderly
                  neighbour may need help. Exact street is not known...&rdquo;
                </p>
                <div className="pt-2 border-t border-white/5 font-mono text-[11px] text-[#64748B]">
                  LOC: Near the main market (unconfirmed)
                </div>
              </div>

              <div className="md:col-span-7 p-5 sm:p-6 space-y-3">
                <div className="rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 flex items-start gap-3">
                  <span
                    className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)] mt-1.5 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                      USER REPORTED
                    </span>
                    <p className="text-sm text-[#F8FAFC]">
                      Water entered houses; elderly neighbour mentioned
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-4 py-3 flex items-start gap-3">
                  <span
                    className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)] mt-1.5 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
                      AI INTERPRETATION
                    </span>
                    <p className="text-sm text-[#F8FAFC]">
                      Access routes may be obstructed (Low confidence)
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-3 flex items-start gap-3">
                  <span
                    className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] mt-1.5 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                      EXTERNAL CONTEXT
                    </span>
                    <p className="text-sm text-[#F8FAFC]">
                      OpenWeatherMap geocoding &amp; weather check
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-16 sm:py-24 space-y-24">
        {/* 1. Interactive "How it works" Section */}
        <LandingHowItWorks />

        {/* 2. Interactive Before & After Comparison */}
        <LandingBeforeAfter />

        {/* Honest Uncertainty Principle Band */}
        <section
          aria-labelledby="uncertainty-engine-heading"
          className="rounded-2xl bg-[#0E1118] border border-white/10 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-6 space-y-4">
            <span className="block font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
              HONEST UNCERTAINTY ENGINE
            </span>
            <h2
              id="uncertainty-engine-heading"
              className="font-heading text-3xl sm:text-4xl font-bold text-white leading-tight"
            >
              Built never to bluff in an emergency.
            </h2>
            <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
              During fast-moving civic incidents, mixing unverified guesses with
              firsthand reports creates dangerous confusion. SAHAAY enforces strict
              provenance across every extracted field.
            </p>
          </div>

          <ul className="lg:col-span-6 space-y-3.5">
            {ENGINE_BULLETS.map((item) => (
              <li
                key={item.label}
                className="flex items-start gap-3 rounded-xl bg-[#07090E]/80 border border-white/10 p-4"
              >
                <span className="w-5 h-5 rounded-full bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0 mt-0.5">
                  <Check
                    className="w-3 h-3 text-emerald-400"
                    aria-hidden="true"
                  />
                </span>
                <div className="text-sm">
                  <strong className="text-white font-semibold">
                    {item.label}:{" "}
                  </strong>
                  <span className="text-[#94A3B8]">{item.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 5. Feature Showcase Section */}
        <section
          id="features"
          aria-labelledby="feature-showcase-heading"
          className="space-y-8"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="block font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
                CAPABILITIES &amp; MODULES
              </span>
              <h2
                id="feature-showcase-heading"
                className="font-heading text-3xl sm:text-4xl font-bold text-white leading-tight"
              >
                Every tool a civic coordinator needs — with zero fake telemetry.
              </h2>
              <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
                Explore the end-to-end SAHAAY workspace across intake, live
                weather verification, real-coordinate mapping, and printable
                situation briefs.
              </p>
            </div>

            <Link
              href="/system"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-300 hover:text-white border border-white/15 bg-white/5 hover:bg-white/10 rounded-full px-4 py-2 transition-colors self-start md:self-auto"
            >
              <Activity className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
              View live system status
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {FEATURE_SHOWCASE.map((feature) => {
              const Icon = feature.icon;
              return (
                <Link
                  key={feature.id}
                  href={feature.href}
                  className={`${feature.span} group bg-[#0E1118] border border-white/10 hover:border-orange-500/40 rounded-2xl p-6 flex flex-col justify-between gap-5 transition-all hover:shadow-[0_0_32px_-12px_rgba(249,115,22,0.3)]`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded-full border ${feature.accent}`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        {feature.badge}
                      </span>
                      <ArrowRight
                        className="w-4 h-4 text-zinc-600 group-hover:text-orange-400 group-hover:translate-x-0.5 transition-all"
                        aria-hidden="true"
                      />
                    </div>

                    <h3 className="font-heading text-xl font-bold text-white group-hover:text-orange-200 transition-colors">
                      {feature.title}
                    </h3>

                    <p className="text-sm text-[#94A3B8] leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 group-hover:text-white pt-2 border-t border-white/5">
                    {feature.cta}
                    <ChevronRight
                      className="w-3.5 h-3.5 text-orange-400"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Quick-Launch Sample Scenarios */}
        <section aria-labelledby="sample-scenarios-heading" className="space-y-6">
          <div className="space-y-1.5">
            <span className="block font-mono text-xs uppercase tracking-[0.16em] text-orange-400">
              ONE-CLICK EVALUATION
            </span>
            <h2
              id="sample-scenarios-heading"
              className="font-heading text-2xl sm:text-3xl font-bold text-white"
            >
              Launch a Sample Scenario
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Link
              href="/report?sample=flood"
              className="group bg-[#0E1118] border border-white/10 hover:border-orange-500/40 rounded-2xl p-6 transition-colors space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-300 border border-orange-500/20">
                  <Waves className="w-3.5 h-3.5" aria-hidden="true" />
                  Flood Scenario
                </span>
                <span className="font-mono text-xs text-[#64748B]">
                  ?sample=flood
                </span>
              </div>
              <h3 className="font-heading text-xl font-bold text-white group-hover:text-orange-300 transition-colors">
                Severe Flooding Near Main Market
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Water entering residential houses with an elderly neighbour who
                may need help and an unconfirmed street location.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-white pt-1">
                Prefill report form
                <ArrowRight
                  className="w-4 h-4 text-orange-400 group-hover:translate-x-0.5 transition-transform"
                  aria-hidden="true"
                />
              </span>
            </Link>

            <Link
              href="/report?sample=branch"
              className="group bg-[#0E1118] border border-white/10 hover:border-orange-500/40 rounded-2xl p-6 transition-colors space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <Trees className="w-3.5 h-3.5" aria-hidden="true" />
                  Obstruction Scenario
                </span>
                <span className="font-mono text-xs text-[#64748B]">
                  ?sample=branch
                </span>
              </div>
              <h3 className="font-heading text-xl font-bold text-white group-hover:text-orange-300 transition-colors">
                Fallen Tree Near Community Centre
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                A large branch blocking one road lane after heavy rain, verifying
                cautious non-diagnostic extraction and missing injury checks.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-white pt-1">
                Prefill report form
                <ArrowRight
                  className="w-4 h-4 text-orange-400 group-hover:translate-x-0.5 transition-transform"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
