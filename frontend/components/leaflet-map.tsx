"use client";

import dynamic from "next/dynamic";
import type { MapMarkerItem } from "@/components/leaflet-map-inner";

const DynamicLeafletMap = dynamic(
  () => import("@/components/leaflet-map-inner"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-64 rounded-xl border border-white/10 bg-[#07090E] flex items-center justify-center text-xs font-mono text-[#64748B]">
        Loading OpenStreetMap view...
      </div>
    ),
  }
);

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  markers: MapMarkerItem[];
  heightClassName?: string;
  allowScrollZoom?: boolean;
}

export function LeafletMap(props: LeafletMapProps) {
  return <DynamicLeafletMap {...props} />;
}
