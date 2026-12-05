import type { Metadata } from "next";
import Link from "next/link";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ArrowRight } from "lucide-react";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SAHAAY AI — Civic Incident Intelligence",
  description:
    "From scattered reports to coordinated action. Informational civic incident-reporting prototype.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${inter.variable} ${jetBrainsMono.variable} dark`}
    >
      <body className="min-h-screen flex flex-col antialiased bg-[#07090E] text-[#F8FAFC] selection:bg-orange-500/30 selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-white focus:text-[#07090E] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:shadow-lg"
        >
          Skip to main content
        </a>
        {/* 1. Top Utility Disclaimer Strip */}
        <div
          role="note"
          aria-label="Emergency safety disclaimer"
          className="bg-[#0B0E14] border-b border-white/5 text-zinc-400 text-xs text-center py-2 px-4"
        >
          <p className="max-w-6xl mx-auto leading-snug">
            SAHAAY AI is an informational prototype. It does not dispatch
            responders or replace emergency services. For immediate danger in
            India, dial <strong className="font-semibold text-rose-400">112</strong>.
          </p>
        </div>

        {/* 2. Floating Sticky Navbar */}
        <header className="sticky top-0 z-40 bg-[#07090E]/80 backdrop-blur-md border-b border-white/5">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70"
            >
              <span className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500/20 to-rose-500/20 border border-orange-500/30 shadow-[0_0_18px_-4px_rgba(249,115,22,0.5)]">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2L4 5.5V12C4 17.2 7.4 21.9 12 23.2C16.6 21.9 20 17.2 20 12V5.5L12 2Z"
                    stroke="#FB923C"
                    strokeWidth="1.8"
                    fill="rgba(249,115,22,0.12)"
                  />
                  <path
                    d="M6.8 12.5H9.6L11.2 9L13.4 15.5L15 12.5H17.2"
                    stroke="#F8FAFC"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="font-heading text-lg font-extrabold tracking-[-0.03em] text-white">
                SAHAAY{" "}
                <span className="font-mono text-sm font-normal text-orange-400/90">
                  AI
                </span>
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="flex flex-wrap items-center gap-1 sm:gap-4"
            >
              <Link
                href="/report"
                className="text-xs sm:text-sm font-medium text-zinc-300 hover:text-white px-2 py-1.5 rounded-md transition-colors"
              >
                Report
              </Link>
              <Link
                href="/incidents"
                className="text-xs sm:text-sm font-medium text-zinc-300 hover:text-white px-2 py-1.5 rounded-md transition-colors"
              >
                History
              </Link>
              <Link
                href="/map"
                className="text-xs sm:text-sm font-medium text-zinc-300 hover:text-white px-2 py-1.5 rounded-md transition-colors"
              >
                Map
              </Link>
              <Link
                href="/brief"
                className="text-xs sm:text-sm font-medium text-zinc-300 hover:text-white px-2 py-1.5 rounded-md transition-colors"
              >
                Brief
              </Link>
              <Link
                href="/system"
                className="text-xs sm:text-sm font-medium text-zinc-300 hover:text-white px-2 py-1.5 rounded-md transition-colors"
              >
                System
              </Link>
              <Link
                href="/report"
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 text-xs sm:text-sm font-semibold px-4 py-1.5 transition-colors ml-1"
              >
                Report Now
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </nav>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          {children}
        </main>

        {/* Minimal Dark Footer */}
        <footer className="border-t border-white/10 bg-[#07090E] mt-16">
          <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#64748B]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-heading font-bold text-sm text-white">
                SAHAAY <span className="font-mono text-xs font-normal text-orange-400">AI</span>
              </span>
              <span>
                Uploaded images are processed in memory and not retained.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                href="/report"
                className="font-medium text-zinc-400 hover:text-white transition-colors"
              >
                Report Incident
              </Link>
              <Link
                href="/incidents"
                className="font-medium text-zinc-400 hover:text-white transition-colors"
              >
                Incident History
              </Link>
              <Link
                href="/map"
                className="font-medium text-zinc-400 hover:text-white transition-colors"
              >
                Map
              </Link>
              <Link
                href="/brief"
                className="font-medium text-zinc-400 hover:text-white transition-colors"
              >
                Situation Brief
              </Link>
              <Link
                href="/system"
                className="font-medium text-zinc-400 hover:text-white transition-colors"
              >
                System
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
