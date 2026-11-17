"use client";

/**
 * Khối giao diện dùng chung cho các trang admin: tiêu đề trang, thanh lọc dạng thẻ, ô tìm kiếm,
 * phân trang, khung chi tiết trượt từ bên phải, ảnh đại diện.
 */
import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getImageUrl } from "@/lib/image-utils";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export interface FilterTab<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** Hàng thẻ lọc (cuộn ngang khi màn hình hẹp) */
export function FilterTabs<T extends string>({ tabs, value, onChange, label }: {
  tabs: FilterTab<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 -mb-1" role="tablist" aria-label={label}>
      {tabs.map(t => {
        const active = t.value === value;
        return (
          <button key={t.value} type="button" role="tab" aria-selected={active} onClick={() => onChange(t.value)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
              active ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}>
            {t.label}
            {t.count !== undefined && (
              <span className={`min-w-5 px-1.5 rounded-full text-[11px] leading-5 text-center ${active ? "bg-white/20" : "bg-slate-100 text-slate-500"}`}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Ô tìm kiếm có nút Tìm. Giữ chữ đang gõ trong state riêng; trang cha đặt `key={giá trị hiện tại}`
 * để ô tự cập nhật khi giá trị trên URL đổi (ví dụ tìm từ thanh tiêu đề).
 */
export function SearchBox({ initial = "", placeholder, onSearch, live = false }: {
  initial?: string;
  placeholder: string;
  onSearch: (q: string) => void;
  /** true: lọc ngay khi gõ (danh sách đã tải sẵn) */
  live?: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  return (
    <form role="search" className="flex gap-2 flex-1 min-w-0"
      onSubmit={e => { e.preventDefault(); onSearch(draft.trim()); }}>
      <div className="relative flex-1 min-w-0">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
        <input
          type="search"
          value={draft}
          onChange={e => { setDraft(e.target.value); if (live || !e.target.value) onSearch(e.target.value.trim()); }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full pl-10 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
        />
      </div>
      {!live && (
        <button type="submit" className="shrink-0 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-black">
          Tìm
        </button>
      )}
    </form>
  );
}

export function Pagination({ page, pageSize, total, onPage, unit = "mục" }: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  unit?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-sm">
      <span className="text-slate-500">
        {first}–{last} / {total} {unit}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Trang trước"
            className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50">
            <span className="material-symbols-outlined text-[20px]">chevron_left</span>
          </button>
          <span className="text-slate-600 font-bold whitespace-nowrap">{page}/{pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Trang sau"
            className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50">
            <span className="material-symbols-outlined text-[20px]">chevron_right</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** Khung chi tiết trượt từ phải (toàn màn hình trên điện thoại). Esc hoặc bấm nền để đóng. */
export function SidePanel({ title, subtitle, onClose, children, footer, wide = false }: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Hộp xác nhận (z-200) đang mở thì để nó xử lý Esc. Nghe ở pha capture để kiểm tra
      // trước khi hộp xác nhận kịp đóng (nếu không, một lần Esc sẽ đóng cả hai).
      if (e.key === "Escape" && !document.querySelector('[role="dialog"][aria-labelledby="app-dialog-title"]')) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/50 backdrop-blur-sm"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true"
        className={`h-full w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} bg-white shadow-2xl flex flex-col`}>
        <header className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-slate-900 leading-snug">{title}</h2>
            {subtitle && <div className="text-sm text-slate-500 mt-0.5">{subtitle}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng"
            className="shrink-0 h-9 w-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">{children}</div>
        {footer && <footer className="px-5 py-4 border-t border-slate-100 bg-slate-50/60">{footer}</footer>}
      </aside>
    </div>
  );
}

export function Avatar({ name, src, size = "h-10 w-10" }: { name?: string; src?: string | null; size?: string }) {
  const url = getImageUrl(src);
  return (
    <span className={`relative ${size} shrink-0 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-500 overflow-hidden`}>
      {(name ?? "?").trim().charAt(0).toUpperCase() || "?"}
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="absolute inset-0 w-full h-full object-cover"
          onError={e => { e.currentTarget.style.display = "none"; }} />
      )}
    </span>
  );
}

/** Dòng "đang tải / trống" trong bảng */
export function TableMessage({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-slate-500">{children}</td>
    </tr>
  );
}

export function Spinner({ className = "size-4" }: { className?: string }) {
  return <span className={`${className} inline-block border-2 border-current/30 border-t-current rounded-full animate-spin`} aria-hidden />;
}

/** Ghi các tham số lọc lên URL (giữ các tham số khác). Giá trị rỗng = xoá khỏi URL. */
export function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return useCallback(
    (patch: Record<string, string | number | null | undefined>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === "") next.delete(k);
        else next.set(k, String(v));
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, params],
  );
}

/** Ô thông tin nhỏ: nhãn + giá trị */
export function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="text-slate-500 shrink-0">{label}</span>
      <span className="text-right text-slate-900 font-medium min-w-0 break-words">{children}</span>
    </div>
  );
}

export function SectionTitle({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-black text-slate-900 mb-2">
      <span className="material-symbols-outlined text-[18px] text-slate-400">{icon}</span>
      {children}
    </h3>
  );
}
