"use client";

/**
 * Lịch chọn ngày nhận / trả phòng, làm mờ các đêm đã có người đặt hoặc chủ nhà chặn.
 * Ngày dạng YYYY-MM-DD. Khoảng kín [from, to): đêm `from` tới đêm trước `to` không đặt được,
 * nhưng ngày `from` vẫn có thể là ngày trả phòng của đơn khác.
 */
import { useMemo, useState } from "react";
import type { BookedRange } from "@/types/api";
import { isoDay } from "@/lib/format";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function parse(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
}

function addDays(d: string, n: number) {
  return isoDay(n, parse(d));
}

export function DateRangeCalendar({
  checkIn,
  checkOut,
  ranges,
  onChange,
  months = 2,
  maxNights = 60,
}: {
  checkIn: string;
  checkOut: string;
  ranges: BookedRange[];
  onChange: (checkIn: string, checkOut: string) => void;
  months?: number;
  maxNights?: number;
}) {
  const today = isoDay(0);
  // Mở ở tháng của ngày nhận phòng đã chọn (ví dụ ngày lấy từ link), không phải luôn tháng này
  const [offset, setOffset] = useState(() => {
    if (!checkIn) return 0;
    const now = new Date();
    const ci = parse(checkIn);
    return Math.min(11, Math.max(0, (ci.getFullYear() - now.getFullYear()) * 12 + ci.getMonth() - now.getMonth()));
  });

  // Các đêm không đặt được
  const blockedNights = useMemo(() => {
    const set = new Map<string, "booked" | "blocked">();
    for (const r of ranges) {
      const from = r.from.slice(0, 10);
      const to = r.to.slice(0, 10);
      for (let d = from; d < to; d = addDays(d, 1)) set.set(d, r.kind);
    }
    return set;
  }, [ranges]);

  /** Đêm đầu tiên bị kín sau ngày nhận phòng: ngày trả phòng không được vượt qua nó */
  const limitAfterCheckIn = useMemo(() => {
    if (!checkIn || checkOut) return null;
    let d = checkIn;
    for (let i = 0; i < maxNights; i++) {
      d = addDays(d, 1);
      if (blockedNights.has(d)) return d;
    }
    return addDays(checkIn, maxNights);
  }, [checkIn, checkOut, blockedNights, maxNights]);

  const pick = (day: string) => {
    if (!checkIn || checkOut || day <= checkIn) {
      // Bắt đầu chọn lại: ngày nhận phòng phải là đêm còn trống
      if (blockedNights.has(day)) return;
      onChange(day, "");
      return;
    }
    // Chọn ngày trả phòng: mọi đêm ở giữa phải trống
    for (let d = checkIn; d < day; d = addDays(d, 1)) {
      if (blockedNights.has(d)) {
        onChange(day, "");
        return;
      }
    }
    onChange(checkIn, day);
  };

  const first = new Date(new Date().getFullYear(), new Date().getMonth() + offset, 1);
  const monthList = Array.from({ length: months }, (_, i) => new Date(first.getFullYear(), first.getMonth() + i, 1));

  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-2">
        <button type="button" disabled={offset === 0} onClick={() => setOffset(o => o - 1)} aria-label="Tháng trước"
          className="h-8 w-8 rounded-full hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center">
          <span className="material-symbols-outlined text-lg">chevron_left</span>
        </button>
        <p className="text-xs text-slate-500 font-medium">
          {!checkIn ? "Chọn ngày nhận phòng" : !checkOut ? "Chọn ngày trả phòng" : "Bấm ngày khác để chọn lại"}
        </p>
        <button type="button" disabled={offset >= 11} onClick={() => setOffset(o => o + 1)} aria-label="Tháng sau"
          className="h-8 w-8 rounded-full hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center">
          <span className="material-symbols-outlined text-lg">chevron_right</span>
        </button>
      </div>
      <div className={`grid gap-4 ${months > 1 ? "sm:grid-cols-2" : ""}`}>
        {monthList.map(month => {
          const y = month.getFullYear();
          const m = month.getMonth();
          const lead = (new Date(y, m, 1).getDay() + 6) % 7;
          const days = new Date(y, m + 1, 0).getDate();
          return (
            <div key={`${y}-${m}`}>
              <p className="text-sm font-black text-center mb-2 capitalize">Tháng {m + 1}/{y}</p>
              <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 mb-1">
                {WEEKDAYS.map(w => <span key={w}>{w}</span>)}
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {Array.from({ length: lead }).map((_, i) => <span key={`e${i}`} />)}
                {Array.from({ length: days }, (_, i) => {
                  const day = isoDay(0, new Date(y, m, i + 1));
                  const past = day < today;
                  const kind = blockedNights.get(day);
                  // Khi đang chọn ngày trả phòng: ngày kín vẫn bấm được nếu là ngày trả phòng hợp lệ
                  const choosingOut = !!checkIn && !checkOut;
                  const validOut = choosingOut && day > checkIn && (!limitAfterCheckIn || day <= limitAfterCheckIn);
                  const disabled = past || (kind && !validOut) || (choosingOut && day > checkIn && !validOut);
                  const isStart = day === checkIn;
                  const isEnd = day === checkOut;
                  const inRange = checkIn && checkOut && day > checkIn && day < checkOut;
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={!!disabled}
                      onClick={() => pick(day)}
                      title={kind === "blocked" ? "Chủ nhà tạm ngưng nhận khách" : kind ? "Đã có người đặt" : undefined}
                      className={`h-9 text-xs font-bold transition-colors ${
                        isStart || isEnd
                          ? "bg-slate-900 text-white rounded-full"
                          : inRange
                            ? "bg-slate-100 text-slate-900"
                            : disabled
                              ? kind && !past
                                ? "text-slate-300 line-through"
                                : "text-slate-300"
                              : "text-slate-700 hover:bg-slate-100 rounded-full"
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4 mt-3 text-[11px] text-slate-500">
        <span className="flex items-center gap-1"><span className="line-through text-slate-300 font-bold">12</span> đã kín</span>
        {(checkIn || checkOut) && (
          <button type="button" onClick={() => onChange("", "")} className="ml-auto font-bold text-slate-700 underline">
            Xoá ngày
          </button>
        )}
      </div>
    </div>
  );
}
