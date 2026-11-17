"use client";

import { useNow } from "./use-now";

/** "Còn 12:34 để khách thanh toán" — đếm ngược tới hạn giữ phòng của đơn chờ thanh toán */
export function PaymentCountdown({ deadline, className = "" }: { deadline?: string | null; className?: string }) {
  const now = useNow(1000);
  if (!deadline) return null;
  const end = new Date(deadline).getTime();
  if (Number.isNaN(end)) return null;
  const left = Math.max(0, Math.floor((end - now) / 1000));

  if (left === 0) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-bold text-red-600 ${className}`}>
        <span className="material-symbols-outlined text-base">timer_off</span>
        Hết thời gian giữ phòng, hệ thống sẽ tự huỷ đơn
      </span>
    );
  }

  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  const clock = h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold ${left < 300 ? "text-red-600" : "text-amber-700"} ${className}`}>
      <span className="material-symbols-outlined text-base">timer</span>
      Còn <span className="tabular-nums">{clock}</span> để khách thanh toán
    </span>
  );
}
