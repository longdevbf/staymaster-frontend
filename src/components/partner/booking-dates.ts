import { formatDate, isoDay } from "@/lib/format";
import { normalizeText } from "@/lib/text";
import type { Booking } from "@/types/api";

/** "2027-01-11T00:00:00" → "2027-01-11" */
export function dayOf(value: string | null | undefined): string {
  return (value ?? "").slice(0, 10);
}

/** "2026-11-27" → "27/11/2026" (đọc theo giờ máy, không lệch múi giờ) */
export function formatDay(day: string): string {
  return day ? formatDate(`${day.slice(0, 10)}T00:00:00`) : "—";
}

/** Số ngày từ ngày a tới ngày b (YYYY-MM-DD), có dấu: b trước a thì âm */
export function daysBetween(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00`);
  const db = new Date(`${b}T00:00:00`);
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

/** Cộng ngày cho chuỗi YYYY-MM-DD */
export function addDays(day: string, n: number): string {
  return isoDay(n, new Date(`${day}T00:00:00`));
}

export interface DayChip {
  label: string;
  className: string;
}

/** Nhãn ngày nhận phòng: "Hôm nay", "Ngày mai", "Còn N ngày", "Quá ngày nhận phòng" */
export function checkInChip(b: Pick<Booking, "checkIn">, today: string): DayChip {
  const diff = daysBetween(today, dayOf(b.checkIn));
  if (diff === 0) return { label: "Hôm nay", className: "bg-emerald-100 text-emerald-700 border-emerald-200" };
  if (diff === 1) return { label: "Ngày mai", className: "bg-blue-100 text-blue-700 border-blue-200" };
  if (diff > 1) return { label: `Còn ${diff} ngày`, className: "bg-slate-100 text-slate-600 border-slate-200" };
  return { label: "Quá ngày nhận phòng", className: "bg-red-100 text-red-700 border-red-200" };
}

/**
 * Lý do chưa check-in được (null = được). Khớp quy tắc của backend:
 * chỉ nhận phòng từ ngày nhận phòng tới trước ngày trả phòng.
 */
export function checkInBlockedReason(b: Pick<Booking, "checkIn" | "checkOut">, today: string): string | null {
  const ci = dayOf(b.checkIn);
  const co = dayOf(b.checkOut);
  if (today < ci) return `Chưa đến ngày nhận phòng (${formatDay(ci)})`;
  if (co && today >= co) return "Đã qua ngày trả phòng. Liên hệ quản trị viên nếu khách vẫn đến.";
  return null;
}

/** Tìm đơn theo mã đơn ("#123" hoặc "123"), tên khách, số điện thoại, phòng, mã phòng */
export function bookingMatches(b: Booking, query: string): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  const idQuery = q.replace(/^#/, "").replace(/^bk/, "").trim();
  if (/^\d+$/.test(idQuery) && String(b.id) === String(Number(idQuery))) return true;
  const digits = q.replace(/[\s.\-]/g, "");
  if (/^\+?\d{3,}$/.test(digits) && (b.userPhone ?? "").replace(/[\s.\-]/g, "").includes(digits.replace(/^\+84/, "0"))) return true;
  return [b.userName, b.roomName, b.roomCode, b.userEmail].some(v => normalizeText(v).includes(q));
}
