"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { amenityDisplay } from "@/lib/amenities";
import { formatVnd } from "@/lib/format";
import { RoomService } from "@/services/room.service";
import type { Amenity, CreateRoomRequest, Room, UpdateRoomRequest } from "@/types/api";
import { PhotoManager } from "./PhotoManager";
import { roomState } from "./room-status";

const inputCls =
  "w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none disabled:opacity-60";
const labelCls = "block text-sm font-bold text-slate-700 mb-1.5";

function randomCode() {
  return `R-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
}

/** "650000" → 650000; "" → null */
function toNumber(v: string): number | null {
  const n = Number(v);
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
}

/** Hộp thêm / sửa phòng: thông tin, giá thường + giá cuối tuần, ảnh, tiện nghi */
export function RoomEditor({
  room,
  propertyId,
  amenities,
  onClose,
  onSaved,
}: {
  /** null = phòng mới */
  room: Room | null;
  propertyId: number;
  amenities: Amenity[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const editing = !!room;
  const [form, setForm] = useState(() => ({
    name: room?.name ?? "",
    roomCode: room?.roomCode ?? randomCode(),
    roomType: room?.roomType ?? "",
    description: room?.description ?? "",
    basePrice: room?.basePrice ? String(room.basePrice) : "",
    weekendPrice: room?.weekendPrice ? String(room.weekendPrice) : "",
    capacity: String(room?.capacity ?? 2),
    bedCount: String(room?.bedCount ?? 1),
    area: room?.area ? String(room.area) : "",
  }));
  const [photos, setPhotos] = useState<string[]>(() =>
    room?.imageUrls?.length ? room.imageUrls : room?.mainImageUrl ? [room.mainImageUrl] : [],
  );
  const [amenityIds, setAmenityIds] = useState<number[]>(() => (room?.amenities ?? []).map(a => a.id));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }));

  const toggleAmenity = (id: number) =>
    setAmenityIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const basePrice = toNumber(form.basePrice);
  const weekendPrice = toNumber(form.weekendPrice);
  const rejected = room ? roomState(room) === "rejected" : false;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!basePrice || basePrice <= 0) return void toast.error("Nhập giá mỗi đêm lớn hơn 0");
    if (weekendPrice !== null && weekendPrice <= 0) return void toast.error("Giá cuối tuần phải lớn hơn 0, hoặc để trống");
    const capacity = toNumber(form.capacity) ?? 0;
    if (capacity < 1) return void toast.error("Số người tối đa ít nhất là 1");
    if (photos.length === 0) return void toast.error("Thêm ít nhất một ảnh phòng");
    if (uploading) return void toast.error("Đợi ảnh tải lên xong rồi lưu");

    const base = {
      name: form.name.trim(),
      roomType: form.roomType.trim() || undefined,
      description: form.description.trim(),
      basePrice,
      capacity,
      bedCount: toNumber(form.bedCount) ?? undefined,
      area: toNumber(form.area) ?? undefined,
      imageUrls: photos,
      amenityIds,
    };

    setSaving(true);
    try {
      if (room) {
        const payload: UpdateRoomRequest = { ...base, weekendPrice: weekendPrice ?? 0 };
        await RoomService.updateRoom(room.id, payload);
        toast.success(rejected ? "Đã lưu và gửi duyệt lại" : "Đã lưu thay đổi");
      } else {
        const payload: CreateRoomRequest = { ...base, roomCode: form.roomCode.trim(), propertyId, weekendPrice };
        await RoomService.createRoom(payload);
        toast.success("Đã tạo phòng. Phòng hiển thị cho khách sau khi được duyệt.");
      }
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Lưu phòng thất bại, vui lòng thử lại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="room-editor-title">
      <div className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-6">
        <div className="bg-white p-5 sm:p-8 rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div className="min-w-0">
              <h3 id="room-editor-title" className="text-xl font-black text-slate-900">
                {editing ? "Sửa phòng" : "Tạo bài đăng mới"}
              </h3>
              <p className="text-sm text-slate-500 mt-0.5">
                Mã phòng: <span className="font-bold text-primary">{form.roomCode}</span>
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Đóng"
              className="h-10 w-10 shrink-0 rounded-2xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-400">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          {rejected && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-100 text-sm text-red-700">
              <p className="font-bold">Phòng bị từ chối{room?.rejectReason ? `: ${room.rejectReason}` : ""}</p>
              <p className="mt-1 text-red-600">Sửa theo góp ý rồi lưu, phòng sẽ tự gửi duyệt lại.</p>
            </div>
          )}

          <form onSubmit={submit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Tên phòng</span>
                <input required maxLength={200} className={inputCls} value={form.name} onChange={set("name")} placeholder="VD: Phòng đôi hướng sông" />
              </label>
              <label className="block">
                <span className={labelCls}>Mã số phòng</span>
                <input required maxLength={50} className={inputCls} value={form.roomCode} onChange={set("roomCode")} disabled={editing} placeholder="P101" />
              </label>
            </div>

            <label className="block">
              <span className={labelCls}>Mô tả</span>
              <textarea rows={3} className={inputCls} value={form.description} onChange={set("description")}
                placeholder="Không gian, view, giường, phòng tắm..." />
              <span className={`mt-1 block text-xs ${form.description.trim().length >= 80 ? "text-emerald-600" : "text-slate-500"}`}>
                {form.description.trim().length}/80 ký tự: nên viết ít nhất 80 ký tự để được duyệt nhanh.
              </span>
            </label>

            <div>
              <span className={labelCls}>Ảnh phòng</span>
              <PhotoManager photos={photos} setPhotos={setPhotos} onUploadingChange={setUploading} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className={labelCls}>Loại phòng</span>
                <input className={inputCls} value={form.roomType} onChange={set("roomType")} placeholder="Tiêu chuẩn, Gia đình..." />
              </label>
              <label className="block">
                <span className={labelCls}>Số giường</span>
                <input type="number" min={1} className={inputCls} value={form.bedCount} onChange={set("bedCount")} />
              </label>
              <label className="block">
                <span className={labelCls}>Diện tích (m²)</span>
                <input type="number" min={0} step="any" className={inputCls} value={form.area} onChange={set("area")} />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className={labelCls}>Giá mỗi đêm (đ)</span>
                <input required type="number" min={0} step="any" className={inputCls} value={form.basePrice} onChange={set("basePrice")} placeholder="650000" />
                {basePrice ? <span className="block text-xs text-slate-500 mt-1">{formatVnd(basePrice)}</span> : null}
              </label>
              <label className="block">
                <span className={labelCls}>Giá cuối tuần (T6, T7)</span>
                <input type="number" min={0} step="any" className={inputCls} value={form.weekendPrice} onChange={set("weekendPrice")} placeholder="Như giá thường" />
                <span className="block text-xs text-slate-500 mt-1">
                  {weekendPrice ? formatVnd(weekendPrice) : "Để trống = như giá thường"}
                </span>
              </label>
              <label className="block">
                <span className={labelCls}>Số người tối đa</span>
                <input required type="number" min={1} className={inputCls} value={form.capacity} onChange={set("capacity")} />
              </label>
            </div>
            <p className="text-xs text-slate-500 -mt-2">
              Giá cuối tuần áp dụng cho đêm thứ Sáu và thứ Bảy. Phí dịch vụ và thuế được cộng thêm cho khách khi đặt.
            </p>

            {amenities.length > 0 && (
              <div>
                <span className={labelCls}>Tiện nghi</span>
                <div className="flex flex-wrap gap-2">
                  {amenities.map(a => {
                    const { icon, label } = amenityDisplay(a);
                    const on = amenityIds.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleAmenity(a.id)}
                        aria-pressed={on}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                          on ? "bg-primary/10 border-primary text-primary" : "bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300"
                        }`}
                      >
                        <span className="material-symbols-outlined text-base">{icon}</span>
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={onClose} className="flex-1 py-3.5 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-50">
                Huỷ
              </button>
              <button type="submit" disabled={saving || uploading}
                className="flex-[2] py-3.5 rounded-2xl text-sm font-bold bg-primary text-white shadow-lg shadow-primary/25 hover:bg-primary/90 disabled:opacity-60 flex items-center justify-center gap-2">
                {saving && <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                {uploading ? "Đang tải ảnh..." : editing ? (rejected ? "Lưu và gửi duyệt lại" : "Lưu thay đổi") : "Lưu bài đăng"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
