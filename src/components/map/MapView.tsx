"use client";

/**
 * Bản đồ OpenStreetMap (Leaflet, không cần API key).
 * - Hiển thị: truyền `markers`.
 * - Chọn vị trí: truyền `picked` + `onPick` (bấm lên bản đồ hoặc kéo ghim để đổi).
 */
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";

export interface MapMarker {
  id: number | string;
  lat: number;
  lng: number;
  /** Chữ trên ghim, ví dụ giá "650k" */
  label?: string;
  /** Nội dung popup (text) */
  title?: string;
  href?: string;
}

/** Trung tâm Việt Nam khi chưa có điểm nào */
const VIETNAM: [number, number] = [16.2, 106.3];

function pinIcon(L: typeof Leaflet, label?: string, active = false) {
  const html = label
    ? `<div style="transform:translate(-50%,-100%);white-space:nowrap;padding:4px 8px;border-radius:999px;font:800 12px/1.2 Manrope,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25);background:${active ? "#0f172a" : "#fff"};color:${active ? "#fff" : "#0f172a"};border:1px solid #e2e8f0">${label}</div>`
    : `<div style="transform:translate(-50%,-100%)"><span class="material-symbols-outlined" style="font-size:40px;color:#135bec;font-variation-settings:'FILL' 1;text-shadow:0 2px 4px rgba(0,0,0,.3)">location_on</span></div>`;
  return L.divIcon({ html, className: "", iconSize: [0, 0] });
}

export function MapView({
  markers = [],
  picked,
  onPick,
  center,
  zoom = 13,
  activeId,
  className = "h-72",
  onMarkerClick,
}: {
  markers?: MapMarker[];
  picked?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  center?: { lat: number; lng: number } | null;
  zoom?: number;
  activeId?: number | string | null;
  className?: string;
  onMarkerClick?: (id: number | string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const pickMarker = useRef<Leaflet.Marker | null>(null);
  /** Chỉ căn lại khung nhìn khi tập điểm đổi, để không mất mức zoom người dùng đã chỉnh khi chỉ đổi ghim đang chọn */
  const lastFit = useRef("");
  const onPickRef = useRef(onPick);
  const onMarkerClickRef = useRef(onMarkerClick);

  useEffect(() => {
    onPickRef.current = onPick;
    onMarkerClickRef.current = onMarkerClick;
  });

  // Tạo bản đồ một lần
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then(mod => {
      if (cancelled || !el.current || map.current) return;
      const leaflet = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as unknown as typeof Leaflet);
      L.current = leaflet;
      const m = leaflet.map(el.current, { scrollWheelZoom: false, attributionControl: true }).setView(VIETNAM, 5);
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      layer.current = leaflet.layerGroup().addTo(m);
      m.on("click", (e: Leaflet.LeafletMouseEvent) => onPickRef.current?.(round(e.latlng.lat), round(e.latlng.lng)));
      map.current = m;
      setTimeout(() => m.invalidateSize(), 50);
    });
    return () => {
      cancelled = true;
      lastFit.current = "";
      map.current?.remove();
      map.current = null;
      layer.current = null;
      pickMarker.current = null;
    };
  }, []);

  // Vẽ lại ghim khi dữ liệu đổi
  useEffect(() => {
    const draw = () => {
      const leaflet = L.current;
      const m = map.current;
      if (!leaflet || !m || !layer.current) return;
      layer.current.clearLayers();
      const points: [number, number][] = [];
      for (const mk of markers) {
        if (!Number.isFinite(mk.lat) || !Number.isFinite(mk.lng) || (mk.lat === 0 && mk.lng === 0)) continue;
        const marker = leaflet.marker([mk.lat, mk.lng], { icon: pinIcon(leaflet, mk.label, mk.id === activeId), zIndexOffset: mk.id === activeId ? 1000 : 0 });
        if (mk.title) {
          const html = mk.href
            ? `<a href="${mk.href}" style="font-weight:700;color:#135bec">${escapeHtml(mk.title)}</a>`
            : `<b>${escapeHtml(mk.title)}</b>`;
          marker.bindPopup(html);
        }
        marker.on("click", () => onMarkerClickRef.current?.(mk.id));
        marker.addTo(layer.current);
        points.push([mk.lat, mk.lng]);
      }

      if (onPickRef.current) {
        if (picked && picked.lat && picked.lng) {
          if (!pickMarker.current) {
            pickMarker.current = leaflet.marker([picked.lat, picked.lng], { icon: pinIcon(leaflet), draggable: true }).addTo(m);
            pickMarker.current.on("dragend", () => {
              const p = pickMarker.current!.getLatLng();
              onPickRef.current?.(round(p.lat), round(p.lng));
            });
          } else {
            pickMarker.current.setLatLng([picked.lat, picked.lng]);
          }
          points.push([picked.lat, picked.lng]);
        } else if (pickMarker.current) {
          pickMarker.current.remove();
          pickMarker.current = null;
        }
      }

      const fitKey = JSON.stringify([points, center?.lat, center?.lng, zoom]);
      if (fitKey === lastFit.current) return;
      lastFit.current = fitKey;
      if (center && center.lat && center.lng) {
        m.setView([center.lat, center.lng], zoom);
      } else if (points.length === 1) {
        m.setView(points[0], zoom);
      } else if (points.length > 1) {
        m.fitBounds(leaflet.latLngBounds(points), { padding: [40, 40], maxZoom: 14 });
      }
    };
    if (map.current) draw();
    else {
      // Bản đồ chưa tạo xong: thử lại sau
      const t = setInterval(() => {
        if (map.current) {
          clearInterval(t);
          draw();
        }
      }, 100);
      return () => clearInterval(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(markers), picked?.lat, picked?.lng, center?.lat, center?.lng, zoom, activeId]);

  return <div ref={el} className={`w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 z-0 ${className}`} />;
}

function round(v: number) {
  return Math.round(v * 1e6) / 1e6;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Toạ độ trung tâm các tỉnh/thành hay gặp, để đặt bản đồ khi cơ sở chưa có vị trí */
export const CITY_CENTERS: Record<string, [number, number]> = {
  "ha noi": [21.0285, 105.8542],
  "ho chi minh": [10.7769, 106.7009],
  "tp. ho chi minh": [10.7769, 106.7009],
  "da nang": [16.0544, 108.2022],
  "hoi an": [15.8801, 108.338],
  "hai phong": [20.8449, 106.6881],
  "can tho": [10.0452, 105.7469],
  "da lat": [11.9404, 108.4583],
  "lam dong": [11.9404, 108.4583],
  "sa pa": [22.3364, 103.8438],
  "sapa": [22.3364, 103.8438],
  "lao cai": [22.4856, 103.9707],
  "nha trang": [12.2388, 109.1967],
  "khanh hoa": [12.2388, 109.1967],
  "phu quoc": [10.2899, 103.984],
  "kien giang": [10.0125, 105.0809],
  "vung tau": [10.346, 107.0843],
  "ninh binh": [20.2506, 105.9745],
  "phan thiet": [10.9289, 108.1021],
  "binh thuan": [10.9289, 108.1021],
  "quy nhon": [13.782, 109.2196],
  "binh dinh": [13.782, 109.2196],
  "hue": [16.4637, 107.5909],
  "quang ninh": [20.9711, 107.0448],
  "ha long": [20.9511, 107.0809],
  "ha giang": [22.8233, 104.9836],
};
