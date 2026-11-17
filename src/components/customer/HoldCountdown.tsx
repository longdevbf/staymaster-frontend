"use client";

import type { Booking } from "@/types/api";
import { useNow } from "./useNow";

/** Thời điểm hết giữ phòng (ms) của đơn chờ thanh toán: paymentDeadline, hoặc createdAt + số phút giữ phòng. */
export function holdDeadline(booking: Pick<Booking, "paymentDeadline" | "createdAt">, holdMinutes = 30): number | null {
  const deadline = booking.paymentDeadline ? new Date(booking.paymentDeadline).getTime() : NaN;
  if (Number.isFinite(deadline)) return deadline;
  const created = booking.createdAt ? new Date(booking.createdAt).getTime() : NaN;
  return Number.isFinite(created) ? created + holdMinutes * 60_000 : null;
}

/** 754000 → "12:34" */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Thời gian còn lại tới `deadline`. remaining = null khi chưa biết (chưa chạy ở trình duyệt hoặc không có hạn). */
export function useHoldRemaining(deadline: number | null): { remaining: number | null; expired: boolean } {
  const now = useNow(deadline !== null);
  if (deadline === null || !now) return { remaining: null, expired: false };
  const remaining = deadline - now;
  return { remaining, expired: remaining <= 0 };
}

/** Nhãn "Giữ phòng cho bạn trong mm:ss" / "Hết thời gian giữ phòng" */
export function HoldCountdown({ deadline, className = "" }: { deadline: number | null; className?: string }) {
  const { remaining, expired } = useHoldRemaining(deadline);
  if (remaining === null) return null;
  if (expired) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 ${className}`}>
        <span className="material-symbols-outlined text-base">timer_off</span>
        Hết thời gian giữ phòng
      </span>
    );
  }
  const urgent = remaining < 5 * 60_000;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
        urgent ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-700"
      } ${className}`}
      role="timer"
    >
      <span className="material-symbols-outlined text-base">timer</span>
      Giữ phòng cho bạn trong <span className="font-black tabular-nums">{formatCountdown(remaining)}</span>
    </span>
  );
}
