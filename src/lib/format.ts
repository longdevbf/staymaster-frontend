// Định dạng dùng chung cho toàn bộ giao diện: tiền "1.450.000 đ", ngày "17/11/2026".

const vnd = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });

/** 1450000 → "1.450.000 đ" */
export function formatVnd(value: number | null | undefined): string {
  return `${vnd.format(Math.round(value ?? 0))} đ`;
}

/** 1450000 → "1,45 tr", 25000000 → "25 tr", 950000 → "950 nghìn" (cho biểu đồ, thẻ nhỏ) */
export function formatVndShort(value: number | null | undefined): string {
  const v = value ?? 0;
  if (Math.abs(v) >= 1_000_000_000) return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(v / 1_000_000_000)} tỷ`;
  if (Math.abs(v) >= 1_000_000) return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(v / 1_000_000)} tr`;
  if (Math.abs(v) >= 1_000) return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(v / 1_000)} nghìn`;
  return formatVnd(v);
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  // "YYYY-MM-DD" là ngày theo lịch: đọc theo giờ máy, không theo UTC (tránh lùi một ngày ở múi giờ âm)
  const dateOnly = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  const d = value instanceof Date ? value
    : dateOnly ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "2026-11-17" → "17/11/2026" */
export function formatDate(value: string | Date | null | undefined, fallback = "—"): string {
  const d = toDate(value);
  return d ? d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : fallback;
}

/** → "14:05 17/11/2026" */
export function formatDateTime(value: string | Date | null | undefined, fallback = "—"): string {
  const d = toDate(value);
  if (!d) return fallback;
  const time = d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${time} ${formatDate(d)}`;
}

/** "vừa xong", "5 phút trước", "3 giờ trước", "2 ngày trước", sau 7 ngày thì ghi ngày */
export function formatRelative(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return "";
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} ngày trước`;
  return formatDate(d);
}

/** Ngày dạng YYYY-MM-DD theo giờ máy (dùng cho input type=date) */
export function isoDay(offsetDays = 0, from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Số đêm giữa hai ngày YYYY-MM-DD */
export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const a = new Date(`${checkIn}T00:00:00`);
  const b = new Date(`${checkOut}T00:00:00`);
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000));
}
