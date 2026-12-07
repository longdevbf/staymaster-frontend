"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { confirmDialog } from "@/components/ui/dialog";
import { BlockDatesDialog } from "@/components/partner/BlockDatesDialog";
import { addDays, dayOf, daysBetween, formatDay } from "@/components/partner/booking-dates";
import { ROOM_STATE_CLASS, ROOM_STATE_LABEL, roomState } from "@/components/partner/room-status";
import { useToday } from "@/components/partner/use-now";
import { PartnerToolsService } from "@/services/partner-tools.service";
import type { BookingStatus, CalendarBlock, CalendarBooking, PartnerCalendar } from "@/types/api";

type CalRoom = PartnerCalendar["rooms"][number];

const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const BAR_CLASS: Record<BookingStatus, string> = {
  pending: "bg-amber-400 text-amber-950",
  confirmed: "bg-blue-600 text-white",
  checked_in: "bg-indigo-600 text-white",
  completed: "bg-emerald-600 text-white",
  cancelled: "bg-slate-300 text-slate-700",
};
const HATCH = { backgroundImage: "repeating-linear-gradient(135deg, #e2e8f0 0 6px, #f8fafc 6px 12px)" };

/** Màn hình rộng: 31 ngày, điện thoại: 14 ngày */
function subscribeWide(cb: () => void) {
  const m = window.matchMedia("(min-width: 768px)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
function useWide() {
  return useSyncExternalStore(subscribeWide, () => window.matchMedia("(min-width: 768px)").matches, () => false);
}

type Selected =
  | { kind: "booking"; room: CalRoom; booking: CalendarBooking; x: number; y: number; above: boolean }
  | null;

export default function PartnerCalendarPage() {
  const today = useToday();
  const wide = useWide();
  const days = wide ? 31 : 14;
  const cell = wide ? 44 : 40;

  const [start, setStart] = useState<string | null>(null);
  const from = start ?? today;
  const [data, setData] = useState<PartnerCalendar | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [selected, setSelected] = useState<Selected>(null);
  const [blockForm, setBlockForm] = useState<{ roomId?: number; from?: string } | null>(null);

  const key = `${from}|${days}|${reloadTick}`;
  useEffect(() => {
    let alive = true;
    PartnerToolsService.calendar(from, days)
      .then(res => {
        if (!alive) return;
        setData(res);
        setLoadedKey(key);
      })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : "Không tải được lịch phòng");
        setLoadedKey(key);
      });
    return () => {
      alive = false;
    };
  }, [from, days, key]);

  const loading = loadedKey !== key;
  const reload = () => setReloadTick(t => t + 1);
  const dayList = Array.from({ length: days }, (_, i) => addDays(from, i));
  const rooms = data?.rooms ?? [];
  const end = addDays(from, days - 1);

  const removeBlock = async (room: CalRoom, block: CalendarBlock) => {
    const last = addDays(dayOf(block.to), -1);
    const ok = await confirmDialog({
      title: "Bỏ chặn ngày?",
      message: `${room.name}: ${formatDay(dayOf(block.from))} đến hết ${formatDay(last)}${block.reason ? `\nLý do: ${block.reason}` : ""}\n\nKhách sẽ đặt được phòng trong những ngày này.`,
      confirmText: "Bỏ chặn",
      danger: true,
    });
    if (!ok) return;
    try {
      await PartnerToolsService.removeBlock(room.id, block.id);
      toast.success("Đã bỏ chặn");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không bỏ chặn được");
    }
  };

  const openBooking = (e: React.MouseEvent<HTMLElement>, room: CalRoom, booking: CalendarBooking) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const above = rect.bottom + 220 > window.innerHeight;
    const x = Math.min(Math.max(8, rect.left), window.innerWidth - 288);
    setSelected({ kind: "booking", room, booking, x, y: above ? window.innerHeight - rect.top + 6 : rect.bottom + 6, above });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">Lịch phòng</h1>
          <p className="text-slate-500 mt-1">Xem phòng nào có khách, ngày nào trống, và chặn ngày khi cần sửa phòng hay dùng riêng.</p>
        </div>
        <button
          onClick={() => setBlockForm({})}
          disabled={rooms.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-900 text-white text-sm font-bold hover:bg-black disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[20px]">block</span>
          Chặn ngày
        </button>
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm">
        <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <button onClick={() => setStart(addDays(from, -days))} aria-label="Khoảng trước"
              className="h-10 w-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50">
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
            <button onClick={() => setStart(null)} disabled={from === today}
              className="h-10 px-4 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Hôm nay
            </button>
            <button onClick={() => setStart(addDays(from, days))} aria-label="Khoảng sau"
              className="h-10 w-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50">
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>
          <p className="text-sm font-bold text-slate-700 flex items-center gap-2">
            {loading && <span className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />}
            {formatDay(from)} – {formatDay(end)}
          </p>
        </div>

        {data === null && loading ? (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : rooms.length === 0 ? (
          <p className="py-16 text-center text-slate-500">Chưa có phòng nào. Đăng phòng ở mục Cơ sở &amp; phòng.</p>
        ) : (
          <div className={`overflow-x-auto transition-opacity ${loading ? "opacity-60" : ""}`}>
            <div className="min-w-max">
              {/* Hàng ngày */}
              <div className="flex border-b border-slate-200">
                <div className="sticky left-0 z-20 bg-white w-32 md:w-48 shrink-0 px-3 py-2 text-xs font-bold text-slate-500 flex items-end border-r border-slate-100">
                  Phòng
                </div>
                {dayList.map((d, i) => {
                  const date = new Date(`${d}T00:00:00`);
                  const wd = date.getDay();
                  const isToday = d === today;
                  const weekend = wd === 5 || wd === 6;
                  const showMonth = i === 0 || date.getDate() === 1;
                  return (
                    <div key={d} style={{ width: cell }}
                      className={`shrink-0 text-center py-1.5 border-r border-slate-100 ${isToday ? "bg-primary/10" : weekend ? "bg-amber-50/70" : ""}`}>
                      <p className="text-[10px] font-bold text-slate-400 h-3 leading-3">{showMonth ? `Th${date.getMonth() + 1}` : ""}</p>
                      <p className={`text-[11px] font-semibold ${isToday ? "text-primary" : "text-slate-500"}`}>{WEEKDAY[wd]}</p>
                      <p className={`text-sm font-black ${isToday ? "text-white bg-primary rounded-full w-7 h-7 mx-auto flex items-center justify-center" : "text-slate-800"}`}>
                        {date.getDate()}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Hàng phòng */}
              {rooms.map(room => {
                const state = roomState(room);
                return (
                  <div key={room.id} className="flex border-b border-slate-100 last:border-b-0">
                    {/* Cao đúng bằng hàng ô ngày (h-16): nhãn trạng thái nằm cùng dòng với mã phòng */}
                    <div className="sticky left-0 z-20 bg-white w-32 md:w-48 h-16 shrink-0 px-3 border-r border-slate-100 min-w-0 flex flex-col justify-center overflow-hidden">
                      <p className="text-sm font-bold text-slate-900 truncate" title={room.name}>{room.name}</p>
                      <p className="flex items-center gap-1 min-w-0 text-[11px] text-slate-500">
                        <span className="truncate">{room.roomCode}</span>
                        {state !== "visible" && (
                          <span className={`shrink-0 px-1.5 py-px rounded border text-[10px] font-bold leading-tight ${ROOM_STATE_CLASS[state]}`}>
                            {ROOM_STATE_LABEL[state]}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="relative h-16" style={{ width: cell * days }}>
                      {/* Ô ngày: bấm ô trống để chặn ngày đó */}
                      <div className="absolute inset-0 flex">
                        {dayList.map(d => {
                          const wd = new Date(`${d}T00:00:00`).getDay();
                          const past = d < today;
                          const tint = d === today ? "bg-primary/10" : wd === 5 || wd === 6 ? "bg-amber-50/70" : "";
                          return (
                            <button
                              key={d}
                              type="button"
                              disabled={past}
                              onClick={() => setBlockForm({ roomId: room.id, from: d })}
                              style={{ width: cell }}
                              title={past ? undefined : `Chặn ${room.name} ngày ${formatDay(d)}`}
                              aria-label={past ? `${room.name}, ${formatDay(d)}` : `Chặn ${room.name} ngày ${formatDay(d)}`}
                              className={`shrink-0 h-full border-r border-slate-100 ${tint} ${past ? "cursor-default" : "hover:bg-slate-100"}`}
                            />
                          );
                        })}
                      </div>

                      {room.blocks.map(block => {
                        const s = Math.max(0, daysBetween(from, dayOf(block.from)));
                        const e = Math.min(days, daysBetween(from, dayOf(block.to)));
                        if (e <= s) return null;
                        return (
                          <button
                            key={`b${block.id}`}
                            type="button"
                            onClick={() => removeBlock(room, block)}
                            className="absolute top-2 bottom-2 rounded-lg border border-slate-300 text-slate-600 text-[11px] font-bold px-1.5 overflow-hidden text-left hover:border-slate-500"
                            style={{ ...HATCH, left: s * cell + 2, width: (e - s) * cell - 4 }}
                            title={`Đã chặn: ${formatDay(dayOf(block.from))} đến hết ${formatDay(addDays(dayOf(block.to), -1))}${block.reason ? ` · ${block.reason}` : ""} — bấm để bỏ chặn`}
                          >
                            <span className="block truncate">{block.reason || "Đã chặn"}</span>
                          </button>
                        );
                      })}

                      {room.bookings.map(b => {
                        const status = normalizeBookingStatus(b.status);
                        const s = Math.max(0, daysBetween(from, dayOf(b.checkIn)));
                        const e = Math.min(days, daysBetween(from, dayOf(b.checkOut)));
                        if (e <= s) return null;
                        const startsBefore = daysBetween(from, dayOf(b.checkIn)) < 0;
                        const endsAfter = daysBetween(from, dayOf(b.checkOut)) > days;
                        return (
                          <button
                            key={`k${b.id}`}
                            type="button"
                            onClick={ev => openBooking(ev, room, b)}
                            className={`absolute top-2 bottom-2 px-2 text-left text-[11px] font-bold shadow-sm overflow-hidden hover:brightness-110 ${BAR_CLASS[status]} ${startsBefore ? "rounded-l-none" : "rounded-l-lg"} ${endsAfter ? "rounded-r-none" : "rounded-r-lg"}`}
                            style={{ left: s * cell + (startsBefore ? 0 : 2), width: (e - s) * cell - (startsBefore ? 0 : 2) - (endsAfter ? 0 : 2) }}
                            title={`#${b.id} · ${b.guestName} · ${BOOKING_STATUS_LABEL[status]}`}
                          >
                            <span className="block truncate leading-tight">{b.guestName}</span>
                            {e - s > 1 && <span className="block truncate leading-tight font-semibold opacity-80">#{b.id}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Chú thích */}
        <div className="p-4 sm:px-5 border-t border-slate-100 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
          {(["pending", "confirmed", "checked_in", "completed"] as BookingStatus[]).map(s => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className={`h-3 w-5 rounded ${BAR_CLASS[s]}`} />{BOOKING_STATUS_LABEL[s]}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-5 rounded border border-slate-300" style={HATCH} />Đã chặn (bấm để bỏ chặn)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-5 rounded bg-amber-50 border border-amber-100" />Đêm T6, T7 (giá cuối tuần)
          </span>
          <span className="text-slate-400">Mỗi ô là một đêm. Bấm ô trống để chặn ngày đó.</span>
        </div>
      </section>

      {selected?.kind === "booking" && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setSelected(null)} onWheel={() => setSelected(null)} onTouchMove={() => setSelected(null)} aria-hidden />
          <div
            role="dialog"
            aria-label={`Đơn #${selected.booking.id}`}
            className="fixed z-50 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 space-y-3"
            style={{ left: selected.x, ...(selected.above ? { bottom: selected.y } : { top: selected.y }) }}
          >
            <BookingPopover room={selected.room} booking={selected.booking} onClose={() => setSelected(null)} />
          </div>
        </>
      )}

      {blockForm && (
        <BlockDatesDialog
          rooms={rooms}
          today={today}
          initial={blockForm}
          onClose={() => setBlockForm(null)}
          onSaved={() => {
            setBlockForm(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function BookingPopover({ room, booking: b, onClose }: { room: CalRoom; booking: CalendarBooking; onClose: () => void }) {
  const status = normalizeBookingStatus(b.status);
  const nights = daysBetween(dayOf(b.checkIn), dayOf(b.checkOut));
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-black text-slate-900 truncate">{b.guestName}</p>
          <p className="text-xs text-slate-500 truncate">#{b.id} · {room.name}</p>
        </div>
        <button onClick={onClose} aria-label="Đóng" className="h-7 w-7 shrink-0 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400">
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-bold ${BAR_CLASS[status]}`}>
        {BOOKING_STATUS_LABEL[status]}
      </span>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <p className="text-xs text-slate-500">Nhận phòng</p>
          <p className="font-bold text-slate-900">{formatDay(dayOf(b.checkIn))}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Trả phòng</p>
          <p className="font-bold text-slate-900">{formatDay(dayOf(b.checkOut))}</p>
        </div>
      </div>
      <p className="text-xs text-slate-500">{nights} đêm{b.guestCount ? ` · ${b.guestCount} khách` : ""}</p>
      <Link href={`/business/checkin-out?q=${b.id}`} className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90">
        Xem ở Check-in/out
        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
      </Link>
    </>
  );
}
