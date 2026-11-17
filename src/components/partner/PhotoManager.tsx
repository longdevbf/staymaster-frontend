"use client";
/* eslint-disable @next/next/no-img-element -- ảnh lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { getImageUrl } from "@/lib/image-utils";
import { UploadService } from "@/services/upload.service";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Quản lý ảnh phòng: xem ảnh hiện có, thêm nhiều ảnh (tải từng ảnh lên), xoá, đặt ảnh chính, đổi thứ tự.
 * Ảnh đầu tiên là ảnh chính. Lưu phòng thì gửi cả danh sách theo đúng thứ tự.
 */
export function PhotoManager({
  photos,
  setPhotos,
  onUploadingChange,
}: {
  photos: string[];
  setPhotos: Dispatch<SetStateAction<string[]>>;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const addFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (input.current) input.current.value = "";
    if (files.length === 0) return;

    const valid: File[] = [];
    for (const f of files) {
      if (!f.type.startsWith("image/")) toast.error(`“${f.name}” không phải ảnh`);
      else if (f.size > MAX_BYTES) toast.error(`“${f.name}” lớn hơn 5 MB`);
      else valid.push(f);
    }
    if (valid.length === 0) return;

    setProgress({ done: 0, total: valid.length });
    onUploadingChange?.(true);
    let ok = 0;
    for (let i = 0; i < valid.length; i++) {
      try {
        const { url } = await UploadService.uploadImage(valid[i]);
        setPhotos(prev => [...prev, url]);
        ok++;
      } catch (err) {
        toast.error(`Không tải được “${valid[i].name}”: ${err instanceof ApiError ? err.message : "lỗi mạng"}`);
      }
      setProgress({ done: i + 1, total: valid.length });
    }
    setProgress(null);
    onUploadingChange?.(false);
    if (ok > 0) toast.success(ok === 1 ? "Đã thêm 1 ảnh" : `Đã thêm ${ok} ảnh`);
  };

  const move = (from: number, to: number) =>
    setPhotos(prev => {
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  const remove = (index: number) => setPhotos(prev => prev.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {photos.map((url, i) => (
          <div key={`${url}-${i}`} className={`relative rounded-2xl overflow-hidden border bg-slate-100 group ${i === 0 ? "border-primary ring-2 ring-primary/30" : "border-slate-200"}`}>
            <img src={getImageUrl(url) ?? ""} alt={`Ảnh ${i + 1}`} className="w-full aspect-[4/3] object-cover" />
            {i === 0 && (
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-primary text-white text-[11px] font-bold shadow">Ảnh chính</span>
            )}
            <button
              type="button"
              onClick={() => remove(i)}
              className="absolute top-2 right-2 h-8 w-8 rounded-full bg-white/90 text-red-600 shadow flex items-center justify-center hover:bg-white"
              title="Xoá ảnh"
              aria-label={`Xoá ảnh ${i + 1}`}
            >
              <span className="material-symbols-outlined text-[18px]">delete</span>
            </button>
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 p-1.5 bg-gradient-to-t from-black/60 to-transparent">
              <button
                type="button"
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
                className="h-7 w-7 rounded-full bg-white/90 text-slate-700 flex items-center justify-center disabled:opacity-30"
                title="Đưa lên trước"
                aria-label={`Đưa ảnh ${i + 1} lên trước`}
              >
                <span className="material-symbols-outlined text-[18px]">chevron_left</span>
              </button>
              {i !== 0 && (
                <button
                  type="button"
                  onClick={() => move(i, 0)}
                  className="px-2 h-7 rounded-full bg-white/90 text-slate-800 text-[11px] font-bold hover:bg-white inline-flex items-center gap-1 min-w-0"
                  title="Đặt làm ảnh chính"
                  aria-label={`Đặt ảnh ${i + 1} làm ảnh chính`}
                >
                  <span className="material-symbols-outlined text-[16px]">star</span>
                  <span className="hidden sm:inline truncate">Làm ảnh chính</span>
                </button>
              )}
              <button
                type="button"
                disabled={i === photos.length - 1}
                onClick={() => move(i, i + 1)}
                className="h-7 w-7 rounded-full bg-white/90 text-slate-700 flex items-center justify-center disabled:opacity-30"
                title="Đưa ra sau"
                aria-label={`Đưa ảnh ${i + 1} ra sau`}
              >
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          disabled={!!progress}
          onClick={() => input.current?.click()}
          className="aspect-[4/3] rounded-2xl border-2 border-dashed border-slate-300 text-slate-500 hover:border-primary hover:text-primary flex flex-col items-center justify-center gap-1 text-xs font-bold disabled:opacity-60"
        >
          {progress ? (
            <>
              <span className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              Đang tải {progress.done + 1 > progress.total ? progress.total : progress.done + 1}/{progress.total}
            </>
          ) : (
            <>
              <span className="material-symbols-outlined text-3xl">add_photo_alternate</span>
              Thêm ảnh
            </>
          )}
        </button>
      </div>

      {progress && (
        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
          <div className="h-full bg-primary transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
        </div>
      )}

      <p className="text-xs text-slate-500">
        Chọn được nhiều ảnh một lúc (JPG, PNG, WEBP, mỗi ảnh tối đa 5 MB). Ảnh đầu tiên là ảnh chính khách thấy trước.
      </p>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={e => addFiles(e.target.files)} />
    </div>
  );
}
