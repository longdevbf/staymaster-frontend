"use client";

import { useState } from "react";
import type { Room } from "@/types/api";
import { getImageUrl } from "@/lib/image-utils";
import { formatVnd } from "@/lib/format";
import { amenityDisplay } from "@/lib/amenities";
import { SidePanel, SectionTitle } from "@/components/admin/AdminUi";

export type ListingState = "pending" | "approved" | "hidden" | "rejected";

export function listingState(room: Room): ListingState {
  const status = room.status?.toLowerCase();
  if (status === "hidden") return "hidden";
  if (status === "rejected") return "rejected";
  if (status === "pending") return "pending";
  return room.isApproved ? "approved" : "pending";
}

export const LISTING_BADGE: Record<ListingState, { label: string; className: string }> = {
  pending: { label: "Chờ duyệt", className: "bg-amber-100 text-amber-800" },
  approved: { label: "Đang hiển thị", className: "bg-emerald-100 text-emerald-800" },
  hidden: { label: "Đã ẩn", className: "bg-slate-200 text-slate-700" },
  rejected: { label: "Bị từ chối", className: "bg-rose-100 text-rose-800" },
};

export function roomImages(room: Room): string[] {
  const list = (room.imageUrls ?? []).filter(Boolean);
  if (list.length > 0) return list;
  return room.mainImageUrl ? [room.mainImageUrl] : [];
}

const hasLocation = (room: Room) => !!room.latitude && !!room.longitude;
const address = (room: Room) =>
  room.fullAddress?.trim() || (room.propertyLocation && room.propertyLocation !== "Chưa cập nhật" ? room.propertyLocation : "");

/** Kiểm tra nhanh trước khi duyệt: điều gì còn thiếu so với một tin đăng tốt */
export function roomChecks(room: Room): { ok: boolean; label: string; problem: string }[] {
  const photos = roomImages(room).length;
  const desc = room.description?.trim().length ?? 0;
  return [
    { ok: photos >= 3, label: `${photos} ảnh phòng`, problem: "Cần thêm ảnh phòng thật, rõ nét (ít nhất 3 ảnh)." },
    { ok: desc >= 80, label: desc >= 80 ? "Có mô tả phòng" : desc ? `Mô tả ngắn (${desc}/80 ký tự)` : "Chưa có mô tả", problem: "Mô tả phòng còn sơ sài, hãy ghi rõ không gian, giường và tiện nghi." },
    { ok: !!address(room), label: address(room) ? "Có địa chỉ" : "Chưa có địa chỉ", problem: "Cơ sở chưa có địa chỉ đầy đủ." },
    { ok: hasLocation(room), label: hasLocation(room) ? "Có vị trí trên bản đồ" : "Chưa có vị trí trên bản đồ", problem: "Cơ sở chưa ghim vị trí trên bản đồ." },
    { ok: (room.amenities?.length ?? 0) > 0, label: `${room.amenities?.length ?? 0} tiện ích`, problem: "Chưa chọn tiện ích của phòng." },
    { ok: room.basePrice > 0, label: room.basePrice > 0 ? "Đã có giá" : "Chưa có giá", problem: "Giá phòng chưa hợp lệ." },
  ];
}

/** Gợi ý sẵn lý do từ chối dựa trên những gì còn thiếu */
export function suggestRejectReason(room: Room): string {
  return roomChecks(room).filter(c => !c.ok).map(c => c.problem).join(" ");
}

/** Xem trước phòng giống khách thấy: ảnh, giá, sức chứa, tiện ích, mô tả. */
export function RoomPreview({ room, onClose, actions }: { room: Room; onClose: () => void; actions?: React.ReactNode }) {
  const images = roomImages(room);
  const [index, setIndex] = useState(0);
  const current = images[Math.min(index, images.length - 1)];
  const state = listingState(room);
  const badge = LISTING_BADGE[state];
  const checks = roomChecks(room);

  return (
    <SidePanel
      wide
      onClose={onClose}
      title={room.name}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${badge.className}`}>{badge.label}</span>
          <span>{room.propertyName}</span>
          <span className="text-slate-400">· {room.roomCode}</span>
        </span>
      }
      footer={
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
          <a href={`/rooms/${room.id}`} target="_blank" rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50">
            <span className="material-symbols-outlined text-[18px]">open_in_new</span>
            Mở trang phòng
          </a>
          {actions && <div className="flex gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
        </div>
      }
    >
      {state === "rejected" && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100 text-sm text-rose-800">
          <p className="font-bold">Đã từ chối</p>
          <p className="mt-1">{room.rejectReason || "Không ghi lý do."}</p>
        </div>
      )}

      <div className="space-y-2">
        <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100 flex items-center justify-center">
          {current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={getImageUrl(current) ?? ""} alt={room.name} className="w-full h-full object-cover" />
          ) : (
            <span className="flex flex-col items-center text-slate-400 text-sm">
              <span className="material-symbols-outlined text-4xl">image_not_supported</span>
              Chưa có ảnh
            </span>
          )}
        </div>
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((src, i) => (
              <button key={`${src}-${i}`} type="button" onClick={() => setIndex(i)} aria-label={`Ảnh ${i + 1}`}
                className={`relative shrink-0 h-16 w-24 rounded-xl overflow-hidden border-2 ${i === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getImageUrl(src) ?? ""} alt="" className="w-full h-full object-cover" />
                {i === 0 && <span className="absolute bottom-0 inset-x-0 bg-black/50 text-white text-[10px] font-bold text-center">Ảnh chính</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="text-sm text-slate-500 flex items-start gap-1">
          <span className="material-symbols-outlined text-[18px]">location_on</span>
          {address(room) || "Chưa có địa chỉ"}
        </p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="text-2xl font-black text-slate-900">{formatVnd(room.basePrice)}<span className="text-sm font-medium text-slate-500"> / đêm</span></p>
          {!!room.weekendPrice && room.weekendPrice > 0 && (
            <p className="text-sm text-slate-600">Thứ Sáu, thứ Bảy: <b>{formatVnd(room.weekendPrice)}</b></p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700">
            <span className="material-symbols-outlined text-[18px]">group</span>Tối đa {room.capacity} khách
          </span>
          {!!room.bedCount && (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700">
              <span className="material-symbols-outlined text-[18px]">bed</span>{room.bedCount} giường
            </span>
          )}
          {!!room.area && (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700">
              <span className="material-symbols-outlined text-[18px]">square_foot</span>{room.area} m²
            </span>
          )}
          {room.roomType && (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700">
              <span className="material-symbols-outlined text-[18px]">meeting_room</span>{room.roomType}
            </span>
          )}
          {room.checkInTime && (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700">
              <span className="material-symbols-outlined text-[18px]">schedule</span>
              Nhận {room.checkInTime} · Trả {room.checkOutTime ?? "—"}
            </span>
          )}
        </div>
      </div>

      <div>
        <SectionTitle icon="checklist">Kiểm tra nhanh</SectionTitle>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm">
          {checks.map(c => (
            <li key={c.problem} className={`flex items-center gap-2 px-3 py-2 rounded-xl ${c.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
              <span className="material-symbols-outlined text-[18px]">{c.ok ? "check_circle" : "error"}</span>
              {c.label}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <SectionTitle icon="widgets">Tiện ích</SectionTitle>
        {room.amenities?.length ? (
          <ul className="flex flex-wrap gap-2">
            {room.amenities.map(a => {
              const d = amenityDisplay(a);
              return (
                <li key={a.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-[18px] text-slate-500">{d.icon}</span>{d.label}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-400">Chưa chọn tiện ích.</p>
        )}
      </div>

      <div>
        <SectionTitle icon="description">Mô tả</SectionTitle>
        <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{room.description?.trim() || "Chưa có mô tả."}</p>
        {room.propertyDescription?.trim() && (
          <>
            <p className="text-xs font-bold text-slate-500 mt-4 mb-1">Về cơ sở</p>
            <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">{room.propertyDescription}</p>
          </>
        )}
      </div>
    </SidePanel>
  );
}
