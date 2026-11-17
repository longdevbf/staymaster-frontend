"use client";

import { MapView } from "@/components/map/MapView";

/** Link Google Maps chỉ đường tới toạ độ */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function hasCoords(lat?: number | null, lng?: number | null): boolean {
  return typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
}

/** Địa chỉ + bản đồ một ghim + nút "Chỉ đường" (khi có toạ độ). */
export function LocationCard({
  lat,
  lng,
  address,
  title,
  mapClassName = "h-72",
}: {
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
  title?: string;
  mapClassName?: string;
}) {
  const located = hasCoords(lat, lng);
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm font-medium text-slate-600">
          <span className="material-symbols-outlined text-lg text-primary">location_on</span>
          <span>{address || "Chủ nhà chưa cập nhật địa chỉ."}</span>
        </p>
        {located && (
          <a
            href={directionsUrl(lat!, lng!)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            <span className="material-symbols-outlined text-lg">directions</span>
            Chỉ đường
          </a>
        )}
      </div>
      {located && (
        <MapView markers={[{ id: "here", lat: lat!, lng: lng!, title: title || address || undefined }]} zoom={15} className={mapClassName} />
      )}
    </div>
  );
}
