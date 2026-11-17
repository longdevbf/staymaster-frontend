"use client";
/* eslint-disable @next/next/no-img-element -- ảnh lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { getImageUrl } from "@/lib/image-utils";
import { normalizeText } from "@/lib/text";
import { CITY_CENTERS, MapView } from "@/components/map/MapView";
import { PropertyService, type Property } from "@/services/property.service";
import { UploadService } from "@/services/upload.service";

const inputCls =
  "w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none";
const labelCls = "block text-sm font-bold text-slate-700 mb-1.5";
const MAX_BYTES = 5 * 1024 * 1024;

/** Giá trị mẫu "Chưa cập nhật" coi như chưa nhập */
function clean(v?: string | null): string {
  const t = (v ?? "").trim();
  return t === "Chưa cập nhật" ? "" : t;
}

/** "14:00:00" → "14:00" */
function hhmm(v: string | null | undefined, fallback: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(v ?? "");
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : fallback;
}

/** Toạ độ trung tâm thành phố theo tên gõ vào ("TP. Hồ Chí Minh", "Đà Nẵng"...) */
function cityCenter(city: string): { lat: number; lng: number } | null {
  const key = normalizeText(city);
  if (!key) return null;
  const candidates = [key, key.replace(/^(thanh pho|tp\.?|tinh)\s*/, "").trim()];
  for (const k of candidates) {
    const c = CITY_CENTERS[k];
    if (c) return { lat: c[0], lng: c[1] };
  }
  return null;
}

/** Hộp sửa hồ sơ cơ sở: địa chỉ, vị trí trên bản đồ, giờ nhận / trả phòng, mô tả, ảnh */
export function PropertyEditor({
  property,
  onClose,
  onSaved,
}: {
  property: Property;
  onClose: () => void;
  onSaved: (p: Property) => void;
}) {
  const [form, setForm] = useState(() => ({
    name: clean(property.name),
    type: clean(property.type),
    city: clean(property.city),
    district: clean(property.district),
    ward: clean(property.ward),
    detailedAddress: clean(property.detailedAddress),
    description: clean(property.description),
    checkInTime: hhmm(property.defaultCheckInTime, "14:00"),
    checkOutTime: hhmm(property.defaultCheckOutTime, "12:00"),
  }));
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(() =>
    property.latitude && property.longitude ? { lat: Number(property.latitude), lng: Number(property.longitude) } : null,
  );
  const [imageUrl, setImageUrl] = useState(property.imageUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }));

  const city = cityCenter(form.city);
  const mapCenter = picked ? null : city;

  const useMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Trình duyệt không hỗ trợ lấy vị trí");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setPicked({ lat: Math.round(pos.coords.latitude * 1e6) / 1e6, lng: Math.round(pos.coords.longitude * 1e6) / 1e6 });
        setLocating(false);
        toast.success("Đã đặt ghim ở vị trí hiện tại. Kéo ghim nếu chưa đúng.");
      },
      err => {
        setLocating(false);
        toast.error(err.code === err.PERMISSION_DENIED
          ? "Bạn chưa cho phép lấy vị trí. Hãy bấm lên bản đồ để chọn."
          : "Không lấy được vị trí hiện tại. Hãy bấm lên bản đồ để chọn.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const uploadImage = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Chỉ chọn file ảnh");
    if (file.size > MAX_BYTES) return void toast.error("Ảnh tối đa 5 MB");
    setUploading(true);
    try {
      const { url } = await UploadService.uploadImage(file);
      setImageUrl(url);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được ảnh");
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return void toast.error("Đợi ảnh tải lên xong rồi lưu");
    setSaving(true);
    try {
      const res = await PropertyService.updateMyProperty({
        name: form.name.trim(),
        type: form.type.trim(),
        city: form.city.trim(),
        district: form.district.trim(),
        ward: form.ward.trim(),
        detailedAddress: form.detailedAddress.trim(),
        description: form.description.trim(),
        imageUrl: imageUrl || undefined,
        latitude: picked?.lat,
        longitude: picked?.lng,
        checkInTime: form.checkInTime || undefined,
        checkOutTime: form.checkOutTime || undefined,
      });
      toast.success(res?.message || "Đã lưu thông tin cơ sở");
      onSaved(res?.property ?? property);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Lưu thất bại, vui lòng thử lại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="property-editor-title">
      <div className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-6">
        <div className="bg-white p-5 sm:p-8 rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h3 id="property-editor-title" className="text-xl font-black text-slate-900">Thông tin cơ sở</h3>
              <p className="text-sm text-slate-500 mt-0.5">Địa chỉ và vị trí đúng giúp khách tìm thấy và đến đúng chỗ.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Đóng"
              className="h-10 w-10 shrink-0 rounded-2xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-400">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <form onSubmit={submit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Tên cơ sở</span>
                <input required maxLength={200} className={inputCls} value={form.name} onChange={set("name")} />
              </label>
              <label className="block">
                <span className={labelCls}>Loại hình</span>
                <input className={inputCls} value={form.type} onChange={set("type")} placeholder="Khách sạn, nhà nghỉ, homestay..." list="property-types" />
                <datalist id="property-types">
                  <option value="Khách sạn" />
                  <option value="Nhà nghỉ" />
                  <option value="Homestay" />
                  <option value="Căn hộ" />
                  <option value="Resort" />
                  <option value="Biệt thự" />
                </datalist>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className={labelCls}>Tỉnh / Thành phố</span>
                <input required className={inputCls} value={form.city} onChange={set("city")} placeholder="Hà Nội" />
              </label>
              <label className="block">
                <span className={labelCls}>Quận / Huyện</span>
                <input className={inputCls} value={form.district} onChange={set("district")} placeholder="Không bắt buộc" />
              </label>
              <label className="block">
                <span className={labelCls}>Phường / Xã</span>
                <input className={inputCls} value={form.ward} onChange={set("ward")} placeholder="Không bắt buộc" />
              </label>
            </div>

            <label className="block">
              <span className={labelCls}>Địa chỉ chi tiết</span>
              <input required className={inputCls} value={form.detailedAddress} onChange={set("detailedAddress")} placeholder="Số nhà, tên đường" />
            </label>

            <div>
              <div className="flex flex-wrap items-end justify-between gap-2 mb-1.5">
                <span className="text-sm font-bold text-slate-700">Vị trí trên bản đồ</span>
                <button type="button" onClick={useMyLocation} disabled={locating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:border-primary hover:text-primary disabled:opacity-60">
                  <span className={`material-symbols-outlined text-base ${locating ? "animate-spin" : ""}`}>{locating ? "progress_activity" : "my_location"}</span>
                  Dùng vị trí hiện tại
                </button>
              </div>
              <MapView
                picked={picked}
                onPick={(lat, lng) => setPicked({ lat, lng })}
                center={mapCenter}
                zoom={picked ? 16 : 13}
                className="h-64 sm:h-72"
              />
              <p className={`text-xs mt-1.5 ${picked ? "text-slate-500" : "text-amber-700 font-semibold"}`}>
                {picked
                  ? `Đã chọn: ${picked.lat.toFixed(5)}, ${picked.lng.toFixed(5)} — kéo ghim hoặc bấm chỗ khác để đổi.`
                  : "Chưa có vị trí. Bấm lên bản đồ đúng chỗ cơ sở của bạn để đặt ghim."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Giờ nhận phòng</span>
                <input type="time" required className={inputCls} value={form.checkInTime} onChange={set("checkInTime")} />
                <span className="block text-xs text-slate-500 mt-1">Khách nhận phòng từ giờ này</span>
              </label>
              <label className="block">
                <span className={labelCls}>Giờ trả phòng</span>
                <input type="time" required className={inputCls} value={form.checkOutTime} onChange={set("checkOutTime")} />
                <span className="block text-xs text-slate-500 mt-1">Khách trả phòng trước giờ này</span>
              </label>
            </div>

            <label className="block">
              <span className={labelCls}>Mô tả</span>
              <textarea rows={3} maxLength={2000} className={inputCls} value={form.description} onChange={set("description")}
                placeholder="Giới thiệu ngắn: vị trí, điểm nổi bật, dịch vụ..." />
            </label>

            <div>
              <span className={labelCls}>Ảnh cơ sở</span>
              <div className="flex items-center gap-4">
                <div className="h-20 w-28 shrink-0 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                  {imageUrl ? (
                    <img src={getImageUrl(imageUrl) ?? ""} alt="Ảnh cơ sở" className="h-full w-full object-cover" />
                  ) : (
                    <span className="material-symbols-outlined">image</span>
                  )}
                </div>
                <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:border-primary hover:text-primary disabled:opacity-60">
                  <span className="material-symbols-outlined text-base">{uploading ? "progress_activity" : "upload"}</span>
                  {uploading ? "Đang tải..." : imageUrl ? "Đổi ảnh" : "Tải ảnh lên"}
                </button>
                <input ref={fileInput} type="file" accept="image/*" hidden onChange={e => uploadImage(e.target.files?.[0])} />
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={onClose} className="flex-1 py-3.5 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-50">
                Đóng
              </button>
              <button type="submit" disabled={saving || uploading}
                className="flex-[2] py-3.5 rounded-2xl text-sm font-bold bg-primary text-white shadow-lg shadow-primary/25 hover:bg-primary/90 disabled:opacity-60 flex items-center justify-center gap-2">
                {saving && <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                Lưu thông tin
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
