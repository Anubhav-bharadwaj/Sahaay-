"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapMarkerItem {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  subtitle?: string;
  color?: string;
  radius?: number;
}

interface LeafletMapInnerProps {
  center: [number, number];
  zoom?: number;
  markers: MapMarkerItem[];
  heightClassName?: string;
  allowScrollZoom?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default function LeafletMapInner({
  center,
  zoom = 13,
  markers,
  heightClassName = "h-64",
  allowScrollZoom = true,
}: LeafletMapInnerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center,
      zoom,
      scrollWheelZoom: allowScrollZoom,
      wheelDebounceTime: 60,
      wheelPxPerZoomLevel: 80,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    // Prevent browser-wide zoom when user pinches trackpad (ctrl+wheel) over the map
    let lastPinchZoomAt = 0;
    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) {
        event.preventDefault();
        event.stopPropagation();
        const now = Date.now();
        if (now - lastPinchZoomAt < 120) return;
        lastPinchZoomAt = now;
        if (event.deltaY < 0) {
          map.zoomIn(1);
        } else if (event.deltaY > 0) {
          map.zoomOut(1);
        }
      }
    };
    el.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      el.removeEventListener("wheel", handleWheel);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    for (const marker of markers) {
      const point: L.LatLngExpression = [marker.latitude, marker.longitude];
      boundsPoints.push(point);
      const circle = L.circleMarker(point, {
        radius: marker.radius ?? 8,
        color: marker.color ?? "#F97316",
        fillColor: marker.color ?? "#F97316",
        fillOpacity: 0.75,
        weight: 2,
      });
      const safeTitle = escapeHtml(marker.title);
      const safeSub = marker.subtitle
        ? `<br/><span style="font-size:11px;color:#475569">${escapeHtml(marker.subtitle)}</span>`
        : "";
      circle.bindPopup(`<strong>${safeTitle}</strong>${safeSub}`);
      circle.addTo(layer);
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [32, 32],
        maxZoom: 15,
      });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], zoom);
    } else {
      map.setView(center, zoom);
    }
  }, [center, zoom, markers]);

  return (
    <div
      ref={containerRef}
      style={{ touchAction: "none" }}
      className={`w-full ${heightClassName} rounded-xl overflow-hidden border border-white/10 bg-[#07090E] z-0`}
    />
  );
}
