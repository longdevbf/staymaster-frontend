"use client";
/* eslint-disable @next/next/no-img-element -- ảnh lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { StatisticsService } from "@/services/statistics.service";
import { BookingService } from "@/services/booking.service";
import { PropertyService, propertyMissing, type Property } from "@/services/property.service";
import { getImageUrl } from "@/lib/image-utils";
import { ApiError } from "@/lib/api-client";
import { formatDate, formatVnd } from "@/lib/format";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import type { Booking, PartnerStats } from "@/types/api";
import { PaymentCountdown } from "@/components/partner/PaymentCountdown";
import { checkInBlockedReason, checkInChip, dayOf } from "@/components/partner/booking-dates";
import { cancelBooking, checkInBooking, checkOutBooking, checkPendingPayment } from "@/components/partner/booking-actions";
import { useToday } from "@/components/partner/use-now";

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=400&auto=format&fit=crop";
const ACTIONABLE_LIMIT = 8;
const GROUP_ORDER = { pending: 0, confirmed: 1, checked_in: 2 } as Record<string, number>;

function StatCard({ icon, tone, label, value, hint }: { icon: string; tone: string; label: string; value: string; hint?: string }) {
  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm">
      <div className={`w-11 h-11 ${tone} rounded-xl flex items-center justify-center mb-4`}>
        <span className="material-symbols-outlined">{icon}</span>
      </div>
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <h3 title={value} className="text-xl 2xl:text-2xl font-black mt-1 text-slate-900 whitespace-nowrap overflow-hidden text-ellipsis tabular-nums">{value}</h3>
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

export default function BusinessDashboard() {
  const today = useToday();
  const [stats, setStats] = useState<PartnerStats | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const reload = useCallback(async () => {
    const [statsData, propertyData, bookingData] = await Promise.all([
      StatisticsService.getPartnerStats(),
      PropertyService.getPartnerProperties(),
      BookingService.getPartnerBookings(),
    ]);
    setStats(statsData);
    setProperties(propertyData ?? []);
    setBookings((bookingData ?? []).map(b => ({ ...b, status: normalizeBookingStatus(b.status) })));
  }, []);

  useEffect(() => {
    reload()
      .catch(err => toast.error(err instanceof ApiError ? err.message : "Không tải được dữ liệu tổng quan"))
      .finally(() => setLoading(false));
  }, [reload]);

  const run = async (b: Booking, action: (b: Booking) => Promise<boolean>) => {
    setBusyId(b.id);
    try {
      if (await action(b)) await reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải lại được dữ liệu");
    } finally {
      setBusyId(null);
    }
  };

  // Đơn cần xử lý: chờ thanh toán, sắp nhận phòng (gần nhất trước), đang lưu trú
  const actionable = bookings
    .filter(b => b.status in GROUP_ORDER)
    .sort((a, b) =>
      GROUP_ORDER[a.status] - GROUP_ORDER[b.status] ||
      (a.status === "checked_in" ? dayOf(a.checkOut).localeCompare(dayOf(b.checkOut)) : dayOf(a.checkIn).localeCompare(dayOf(b.checkIn))));
  const recent = [...bookings]
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || b.id - a.id)
    .slice(0, 5);
  const incomplete = properties.map(p => ({ p, missing: propertyMissing(p) })).find(x => x.missing.length > 0);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32">
        <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-500 font-bold">Đang tải tổng quan...</p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-8">
        <h2 className="text-3xl font-black tracking-tight text-slate-900">Tổng quan</h2>
        <p className="text-slate-500 mt-1">Tiền bạn nhận, công suất phòng và các đơn cần xử lý.</p>
      </div>

      {incomplete && (
        <div className="mb-8 p-5 rounded-3xl bg-amber-50 border border-amber-200 flex flex-col md:flex-row md:items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined">storefront</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-black text-amber-900">Hoàn thiện hồ sơ cơ sở</p>
            <p className="text-sm text-amber-800 mt-0.5">
              {incomplete.p.name} còn thiếu: <b>{incomplete.missing.join(", ")}</b>. Bổ sung để khách tìm thấy cơ sở khi tìm theo thành phố và “Gợi ý gần tôi”.
            </p>
          </div>
          <Link href="/business/listings?edit=property"
            className="px-5 py-2.5 rounded-2xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 text-center shrink-0">
            Bổ sung ngay
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <StatCard icon="payments" tone="bg-blue-100 text-blue-600" label="Đã nhận (sau phí)"
          value={formatVnd(stats?.totalRevenue)} hint="Tiền phòng + thuế của các đơn đã hoàn tất (phí dịch vụ do khách trả thêm)" />
        <StatCard icon="calendar_today" tone="bg-purple-100 text-purple-600" label="Đơn đang hoạt động"
          value={String(stats?.activeBookingsCount ?? 0)} />
        <StatCard icon="bed" tone="bg-amber-100 text-amber-600" label="Tỷ lệ lấp đầy hôm nay"
          value={`${(stats?.occupancyRate ?? 0).toFixed(1)}%`} hint={stats?.totalRooms ? `${stats.totalRooms} phòng` : undefined} />
        <StatCard icon="star" tone="bg-rose-100 text-rose-600" label="Điểm đánh giá"
          value={stats?.averageRating ? `${stats.averageRating.toFixed(1)} / 5` : "Chưa có"}
          hint={stats?.totalReviews ? `${stats.totalReviews} đánh giá` : undefined} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-2 space-y-8 min-w-0">
          <section>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xl font-bold">Đơn cần xử lý</h4>
              <Link className="text-primary text-sm font-bold hover:underline" href="/business/checkin-out">Xem tất cả</Link>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {actionable.length === 0 ? (
                <p className="p-8 text-center text-slate-500">Không có đơn nào cần xử lý.</p>
              ) : (
                actionable.slice(0, ACTIONABLE_LIMIT).map(b => {
                  const busy = busyId === b.id;
                  const blocked = b.status === "confirmed" ? checkInBlockedReason(b, today) : null;
                  const chip = b.status === "confirmed" ? checkInChip(b, today) : null;
                  return (
                    <div key={b.id} className="p-4 border-b border-slate-100 last:border-b-0 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">#{b.id} · {b.userName || "Khách"}</p>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${BOOKING_STATUS_CLASS[b.status]}`}>
                            {BOOKING_STATUS_LABEL[b.status]}
                          </span>
                          {chip && <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${chip.className}`}>{chip.label}</span>}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {b.roomName} · {formatDate(b.checkIn)} → {formatDate(b.checkOut)} · Khách trả {formatVnd(b.totalPrice)}
                          {b.partnerEarning != null && <> · <span className="font-semibold text-emerald-700">Bạn nhận {formatVnd(b.partnerEarning)}</span></>}
                        </p>
                        {b.status === "pending" && <PaymentCountdown deadline={b.paymentDeadline} className="mt-1" />}
                        {blocked && <p className="text-xs text-slate-400 mt-1">{blocked}</p>}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        {b.status === "pending" && (
                          <>
                            <button disabled={busy} onClick={() => run(b, checkPendingPayment)}
                              title="Hỏi lại SePay xem khách đã chuyển khoản chưa. Đơn chỉ được xác nhận khi đã nhận đủ tiền."
                              className="text-xs font-bold px-3 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-50">
                              Kiểm tra tiền
                            </button>
                            <button disabled={busy} onClick={() => run(b, x => cancelBooking(x, "Từ chối"))}
                              className="text-xs font-bold px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50">
                              Từ chối
                            </button>
                          </>
                        )}
                        {b.status === "confirmed" && (
                          <button disabled={busy || !!blocked} onClick={() => run(b, checkInBooking)} title={blocked ?? undefined}
                            className="text-xs font-bold px-3 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed">
                            Check-in
                          </button>
                        )}
                        {b.status === "checked_in" && (
                          <button disabled={busy} onClick={() => run(b, checkOutBooking)}
                            className="text-xs font-bold px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-black disabled:opacity-50">
                            Check-out
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              {actionable.length > ACTIONABLE_LIMIT && (
                <Link href="/business/checkin-out" className="block p-3 text-center text-sm font-bold text-primary bg-slate-50 hover:bg-slate-100">
                  Còn {actionable.length - ACTIONABLE_LIMIT} đơn nữa
                </Link>
              )}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xl font-bold">Cơ sở lưu trú</h4>
              <Link className="text-primary text-sm font-bold hover:underline" href="/business/listings">Quản lý phòng</Link>
            </div>
            <div className="space-y-4">
              {properties.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-200 text-center">
                  <p className="text-slate-500">Chưa có cơ sở lưu trú.</p>
                </div>
              ) : (
                properties.map(p => (
                  <div key={p.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-4 sm:gap-6">
                    <div className="w-full sm:w-40 h-40 sm:h-28 flex-shrink-0 bg-slate-200 rounded-xl overflow-hidden">
                      <img
                        alt={p.name}
                        className="w-full h-full object-cover"
                        src={getImageUrl(p.imageUrl) || FALLBACK_IMAGE}
                        onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMAGE; }}
                      />
                    </div>
                    <div className="flex-1 min-w-0 py-1">
                      <div className="flex flex-wrap justify-between gap-2">
                        <h5 className="text-lg font-bold break-words min-w-0">{p.name}</h5>
                        <span className={`px-2 py-1 rounded-md text-xs font-bold h-fit ${
                          p.status === "active" ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"
                        }`}>
                          {p.status === "active" ? "Đang hoạt động" : p.status === "pending" ? "Chờ duyệt" : "Tạm ngừng"}
                        </span>
                      </div>
                      <p className="text-slate-500 text-sm flex items-center gap-1 mt-1">
                        <span className="material-symbols-outlined text-sm">location_on</span>
                        {[p.district, p.city].filter(v => v && v !== "Chưa cập nhật").join(", ") || "Chưa có địa chỉ"}
                      </p>
                      <div className="flex items-center gap-6 mt-4">
                        <div>
                          <p className="text-xs font-semibold text-slate-400">Loại hình</p>
                          <p className="text-sm font-bold">{p.type || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-400">Số phòng</p>
                          <p className="text-sm font-bold">{p.rooms?.length ?? 0} phòng</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="min-w-0">
          <h4 className="text-xl font-bold mb-4">Đơn mới nhất</h4>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {recent.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">Chưa có đơn đặt phòng.</p>
            ) : (
              recent.map(b => (
                <Link key={b.id} href={`/business/checkin-out?q=${b.id}`}
                  className="p-4 border-b border-slate-100 last:border-b-0 flex items-center gap-3 hover:bg-slate-50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate">{b.userName || `Khách #${b.userId}`}</p>
                    <p className="text-xs text-slate-500 truncate">#{b.id} · {b.roomName} · {formatDate(b.checkIn)}</p>
                    <p className="text-xs text-slate-500">
                      {b.partnerEarning != null ? `Bạn nhận ${formatVnd(b.partnerEarning)}` : `Khách trả ${formatVnd(b.totalPrice)}`}
                    </p>
                  </div>
                  <span className={`text-[11px] font-bold px-2 py-1 rounded-md border shrink-0 ${BOOKING_STATUS_CLASS[b.status]}`}>
                    {BOOKING_STATUS_LABEL[b.status]}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}
