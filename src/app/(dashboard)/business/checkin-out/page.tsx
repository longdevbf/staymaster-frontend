"use client";
/* eslint-disable @next/next/no-img-element -- ảnh lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { formatDate, formatDateTime, formatVnd } from "@/lib/format";
import { getImageUrl } from "@/lib/image-utils";
import { BookingService } from "@/services/booking.service";
import type { Booking, BookingStatus } from "@/types/api";
import { PaymentCountdown } from "@/components/partner/PaymentCountdown";
import { bookingMatches, checkInBlockedReason, checkInChip, dayOf } from "@/components/partner/booking-dates";
import { cancelBooking, checkInBooking, checkOutBooking } from "@/components/partner/booking-actions";
import { useToday } from "@/components/partner/use-now";

type Tab = "checkin" | "checkout" | "pending" | "history";

const TABS: { id: Tab; label: string; icon: string; badge: string; statuses: BookingStatus[]; empty: string }[] = [
  { id: "checkin", label: "Nhận phòng", icon: "login", badge: "bg-primary", statuses: ["confirmed"], empty: "Không có khách nào chờ nhận phòng." },
  { id: "checkout", label: "Trả phòng", icon: "logout", badge: "bg-emerald-600", statuses: ["checked_in"], empty: "Không có khách nào đang lưu trú." },
  { id: "pending", label: "Chờ thanh toán", icon: "hourglass_top", badge: "bg-amber-500", statuses: ["pending"], empty: "Không có đơn nào đang chờ khách thanh toán." },
  { id: "history", label: "Lịch sử", icon: "history", badge: "bg-slate-500", statuses: ["completed", "cancelled"], empty: "Chưa có đơn đã kết thúc." },
];

const time = (v?: string | null) => (v ? new Date(v).getTime() : 0);

const SORT: Record<Tab, (a: Booking, b: Booking) => number> = {
  checkin: (a, b) => dayOf(a.checkIn).localeCompare(dayOf(b.checkIn)) || a.id - b.id,
  checkout: (a, b) => dayOf(a.checkOut).localeCompare(dayOf(b.checkOut)) || a.id - b.id,
  pending: (a, b) => (time(a.paymentDeadline) || time(a.createdAt)) - (time(b.paymentDeadline) || time(b.createdAt)),
  history: (a, b) => dayOf(b.checkOut).localeCompare(dayOf(a.checkOut)) || b.id - a.id,
};

export default function CheckInOutPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CheckInOut />
    </Suspense>
  );
}

function Loading() {
  return (
    <div className="py-24 flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      <p className="text-slate-500 font-semibold">Đang tải đơn đặt phòng...</p>
    </div>
  );
}

function CheckInOut() {
  const urlQuery = useSearchParams().get("q") ?? "";
  const today = useToday();

  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [search, setSearch] = useState(urlQuery);
  // null = tự chọn: tab đầu tiên có kết quả khi tìm từ thanh tìm kiếm phía trên
  const [pickedTab, setPickedTab] = useState<Tab | null>(null);
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  if (urlQuery !== seenQuery) {
    setSeenQuery(urlQuery);
    setSearch(urlQuery);
    setPickedTab(null);
  }
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await BookingService.getPartnerBookings();
      setBookings((data ?? []).map(b => ({ ...b, status: normalizeBookingStatus(b.status) })));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được danh sách đặt phòng");
      setBookings(prev => prev ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const matching = (bookings ?? []).filter(b => bookingMatches(b, search));
  const byTab = Object.fromEntries(
    TABS.map(t => [t.id, matching.filter(b => t.statuses.includes(b.status)).sort(SORT[t.id])]),
  ) as Record<Tab, Booking[]>;

  const autoTab: Tab = search.trim() ? TABS.find(t => byTab[t.id].length > 0)?.id ?? "checkin" : "checkin";
  const tab = pickedTab ?? autoTab;
  const list = byTab[tab];
  const tabInfo = TABS.find(t => t.id === tab)!;

  const run = async (b: Booking, action: (b: Booking) => Promise<boolean>) => {
    setBusyId(b.id);
    try {
      if (await action(b)) await load();
    } finally {
      setBusyId(null);
    }
  };

  const downloadInvoice = async (b: Booking) => {
    setBusyId(b.id);
    try {
      await BookingService.downloadInvoice(b.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được hoá đơn");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Check-in / Check-out</h1>
        <p className="text-slate-500 mt-1">Khách sắp đến, đang ở, đơn chờ thanh toán và lịch sử ở cùng một nơi.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 sm:p-4 flex flex-col xl:flex-row gap-3 xl:items-center xl:justify-between">
        <div className="grid grid-cols-2 sm:flex gap-1.5 p-1.5 bg-slate-100 rounded-2xl" role="tablist">
          {TABS.map(t => {
            const count = byTab[t.id].length;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                onClick={() => setPickedTab(t.id)}
                className={`py-2 px-3 sm:px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  active ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <span className={`material-symbols-outlined text-[18px] ${active ? "text-primary" : ""}`}>{t.icon}</span>
                {t.label}
                {count > 0 && t.id !== "history" && (
                  <span className={`${t.badge} text-white text-[11px] min-w-5 h-5 rounded-full flex items-center justify-center px-1.5 font-bold`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full xl:w-80">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
          <input
            type="search"
            placeholder="Mã đơn, tên khách, số điện thoại, phòng..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPickedTab(null);
            }}
          />
        </div>
      </div>

      {bookings === null ? (
        <Loading />
      ) : list.length === 0 ? (
        <div className="py-20 bg-white rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-3 text-center px-6">
          <span className="material-symbols-outlined text-5xl text-slate-300">event_available</span>
          <p className="font-bold text-slate-700">{search.trim() ? `Không tìm thấy đơn khớp “${search.trim()}”` : tabInfo.empty}</p>
          {search.trim() && (
            <button onClick={() => setSearch("")} className="text-sm font-bold text-primary hover:underline">Xoá tìm kiếm</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {list.map(b => (
            <BookingCard
              key={b.id}
              booking={b}
              tab={tab}
              today={today}
              busy={busyId === b.id}
              onCheckIn={() => run(b, checkInBooking)}
              onCheckOut={() => run(b, checkOutBooking)}
              onCancel={() => run(b, x => cancelBooking(x, "Huỷ"))}
              onInvoice={() => downloadInvoice(b)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BookingCard({
  booking: b,
  tab,
  today,
  busy,
  onCheckIn,
  onCheckOut,
  onCancel,
  onInvoice,
}: {
  booking: Booking;
  tab: Tab;
  today: string;
  busy: boolean;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onCancel: () => void;
  onInvoice: () => void;
}) {
  const status = normalizeBookingStatus(b.status);
  const chip = tab === "checkin" ? checkInChip(b, today) : null;
  const blocked = tab === "checkin" ? checkInBlockedReason(b, today) : null;
  const avatar = getImageUrl(b.userAvatar);

  return (
    <article className="@container bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      <div className="p-5 sm:p-6 flex-1 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 bg-slate-900 text-white rounded-lg text-xs font-bold">#{b.id}</span>
          <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${BOOKING_STATUS_CLASS[status]}`}>
            {BOOKING_STATUS_LABEL[status]}
          </span>
          {chip && <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${chip.className}`}>{chip.label}</span>}
          <span className="ml-auto text-xs text-slate-500">Đặt lúc {formatDateTime(b.createdAt)}</span>
        </div>

        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-5">
          <div className="space-y-4 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-400">
                {avatar ? <img src={avatar} alt={b.userName} className="w-full h-full object-cover" /> : <span className="material-symbols-outlined">person</span>}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 leading-tight truncate">{b.userName || "Khách"}</p>
                {b.userPhone ? (
                  <a href={`tel:${b.userPhone}`} className="text-sm text-primary font-semibold hover:underline">{b.userPhone}</a>
                ) : (
                  <p className="text-sm text-slate-400">Chưa có số điện thoại</p>
                )}
                {b.guestCount ? <p className="text-xs text-slate-500">{b.guestCount} khách</p> : null}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 min-w-0">
              <p className="text-xs text-slate-500">Phòng</p>
              <p className="font-bold text-slate-900 truncate">{b.roomName}</p>
              <p className="text-xs text-slate-500">{b.roomCode}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
              <div>
                <p className="text-xs text-slate-500">Nhận phòng</p>
                <p className="font-bold text-slate-900">{formatDate(b.checkIn)}</p>
                {b.checkInTime && <p className="text-xs text-slate-500">từ {b.checkInTime}</p>}
              </div>
              <span className="text-xs font-bold text-slate-400 px-2 py-1 rounded-full bg-slate-100">{b.nights} đêm</span>
              <div>
                <p className="text-xs text-slate-500">Trả phòng</p>
                <p className="font-bold text-slate-900">{formatDate(b.checkOut)}</p>
                {b.checkOutTime && <p className="text-xs text-slate-500">trước {b.checkOutTime}</p>}
              </div>
            </div>
            <div className="p-3 rounded-2xl border border-slate-100 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-slate-500">Khách trả</span>
                <span className="font-bold text-slate-900">{formatVnd(b.totalPrice)}</span>
              </div>
              {b.partnerEarning != null && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-slate-500">Bạn nhận</span>
                  <span className="text-lg font-black text-emerald-600">{formatVnd(b.partnerEarning)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {b.note && (
          <div className="p-3 bg-amber-50 border border-amber-100 rounded-2xl flex gap-2 items-start">
            <span className="material-symbols-outlined text-amber-500 text-[18px] mt-0.5">sticky_note_2</span>
            <p className="text-sm text-amber-800">“{b.note}”</p>
          </div>
        )}
      </div>

      <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-100">
        {tab === "checkin" && (
          <div className="space-y-2">
            <button
              disabled={busy || !!blocked}
              onClick={onCheckIn}
              className="w-full h-12 bg-slate-900 hover:bg-primary text-white rounded-2xl font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:hover:bg-slate-900 disabled:cursor-not-allowed"
            >
              <span className={`material-symbols-outlined text-[20px] ${busy ? "animate-spin" : ""}`}>{busy ? "progress_activity" : "login"}</span>
              Xác nhận check-in
            </button>
            {blocked && <p className="text-xs text-slate-500 text-center">{blocked}</p>}
          </div>
        )}

        {tab === "checkout" && (
          <button
            disabled={busy}
            onClick={onCheckOut}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-[20px] ${busy ? "animate-spin" : ""}`}>{busy ? "progress_activity" : "task_alt"}</span>
            Hoàn tất &amp; check-out
          </button>
        )}

        {tab === "pending" && (
          <div className="flex flex-col @md:flex-row @md:items-center gap-3">
            <div className="flex-1 min-w-0">
              <PaymentCountdown deadline={b.paymentDeadline} />
              <p className="text-xs text-slate-500 mt-0.5">Đơn tự xác nhận khi khách chuyển khoản xong.</p>
            </div>
            <button
              disabled={busy}
              onClick={onCancel}
              className="px-4 h-10 rounded-xl border border-red-200 text-red-600 text-sm font-bold hover:bg-red-50 disabled:opacity-50 shrink-0"
            >
              Huỷ đơn
            </button>
          </div>
        )}

        {tab === "history" && (
          status === "completed" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600">
                <span className="material-symbols-outlined text-emerald-500 text-[20px]">check_circle</span>
                Đã hoàn tất{b.partnerEarning != null ? ` · Bạn đã nhận ${formatVnd(b.partnerEarning)}` : ""}
              </span>
              <button
                disabled={busy}
                onClick={onInvoice}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:border-primary hover:text-primary disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                Hoá đơn PDF
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500">
              <span className="material-symbols-outlined text-red-400 text-[20px]">cancel</span>
              Đơn đã huỷ
            </span>
          )
        )}
      </div>
    </article>
  );
}
