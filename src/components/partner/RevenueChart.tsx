"use client";

import { formatVnd, formatVndShort } from "@/lib/format";

export interface RevenueMonth {
  /** "yyyy-MM" */
  month: string;
  earning: number;
  bookings: number;
  nights: number;
  occupancy: number;
}

/** "2026-06" → { short: "T6", long: "Tháng 6/2026", year: 2026, m: 6 } */
export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { short: `T${m}`, long: `Tháng ${m}/${y}`, year: y, m };
}

/** Làm tròn lên mốc dễ đọc: 3,7 tr → 4 tr; 12,3 tr → 15 tr */
function niceMax(v: number): number {
  if (v <= 0) return 1_000_000;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return step * exp;
}

/**
 * Biểu đồ cột tiền bạn nhận theo tháng (một chuỗi số liệu, không cần chú thích màu).
 * Rê chuột / chạm / tab vào cột để xem chi tiết tháng.
 */
export function RevenueChart({ data }: { data: RevenueMonth[] }) {
  // Chừa khoảng trống phía trên cột cao nhất cho nhãn số
  const max = niceMax(Math.max(0, ...data.map(d => d.earning)) * 1.12);
  const ticks = [1, 0.5, 0].map(f => max * f);
  const peak = data.reduce((best, d, i) => (d.earning > (data[best]?.earning ?? 0) ? i : best), 0);
  const many = data.length > 8;

  return (
    <div className="flex gap-2" role="img" aria-label="Biểu đồ tiền bạn nhận theo tháng; xem bảng bên dưới để có số liệu đầy đủ">
      {/* Trục giá trị */}
      <div className="relative w-12 shrink-0 h-56 text-[11px] text-slate-400 tabular-nums">
        {ticks.map((t, i) => (
          <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - t / max) * 100}%` }}>
            {t === 0 ? "0" : formatVndShort(t)}
          </span>
        ))}
      </div>

      <div className="flex-1 min-w-0">
        <div className="relative h-56">
          {/* Lưới ngang mờ */}
          {ticks.map((t, i) => (
            <div key={i} className={`absolute inset-x-0 border-t ${t === 0 ? "border-slate-300" : "border-dashed border-slate-100"}`}
              style={{ top: `${(1 - t / max) * 100}%` }} />
          ))}

          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => {
              const h = (d.earning / max) * 100;
              const label = monthLabel(d.month);
              const align = i < 2 ? "left-0" : i > data.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <div key={d.month} tabIndex={0}
                  className="group relative flex-1 h-full flex flex-col justify-end items-center outline-none"
                  aria-label={`${label.long}: ${formatVnd(d.earning)}, ${d.bookings} đơn`}>
                  {d.earning > 0 && (
                    <span className={`mb-1 text-[10px] sm:text-[11px] font-bold text-slate-600 tabular-nums whitespace-nowrap ${many && i !== peak ? "hidden md:block" : ""}`}>
                      {formatVndShort(d.earning)}
                    </span>
                  )}
                  <div
                    className="w-full max-w-12 rounded-t-[4px] bg-primary/80 group-hover:bg-primary group-focus-visible:bg-primary transition-colors"
                    style={{ height: d.earning > 0 ? `max(${h}%, 3px)` : 0 }}
                  />
                  {/* Chú thích khi rê chuột */}
                  <div className={`pointer-events-none absolute ${align} z-10 hidden group-hover:block group-focus-visible:block`}
                    style={{ bottom: `calc(${Math.min(h, 100)}% + 22px)` }}>
                    <div className="rounded-xl bg-slate-900 text-white px-3 py-2 text-xs shadow-lg whitespace-nowrap">
                      <p className="font-bold">{label.long}</p>
                      <p>Bạn nhận: <b>{formatVnd(d.earning)}</b></p>
                      <p className="text-slate-300">{d.bookings} đơn · {d.nights} đêm · lấp đầy {d.occupancy}%</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Nhãn tháng */}
        <div className="flex gap-[2px] mt-2">
          {data.map((d, i) => {
            const label = monthLabel(d.month);
            return (
              <div key={d.month} className="flex-1 text-center leading-tight">
                <span className="text-[11px] font-semibold text-slate-500">{label.short}</span>
                {(i === 0 || label.m === 1) && <span className="block text-[10px] text-slate-400">{label.year}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
