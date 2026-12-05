"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { fetchApiHealth } from "@/lib/api";

type HealthState = "checking" | "online" | "offline";

export function ApiHealthBadge() {
  const [state, setState] = useState<HealthState>("checking");

  useEffect(() => {
    const controller = new AbortController();

    fetchApiHealth(controller.signal)
      .then((data) => {
        setState(data.status === "ok" ? "online" : "offline");
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setState("offline");
      });

    return () => controller.abort();
  }, []);

  if (state === "checking") {
    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-400 bg-white/5 border border-white/10 px-3 py-1 rounded-full"
      >
        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
        Checking API
      </span>
    );
  }

  if (state === "online") {
    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-red-400 bg-red-500/10 border border-red-500/25 px-3 py-1 rounded-full"
        title="API Online (/health ok)"
        aria-label="API Live (/health ok)"
      >
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
        </span>
        LIVE
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-1.5 font-mono text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full"
    >
      <AlertCircle className="w-3 h-3" aria-hidden="true" />
      API Offline
    </span>
  );
}
