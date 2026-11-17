"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { StatisticsService } from "@/services/statistics.service";
import { BookingService } from "@/services/booking.service";
import { PropertyService, Property } from "@/services/property.service";
import { getImageUrl } from "@/lib/image-utils";
import { ApiError } from "@/lib/api-client";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { Booking, PartnerStats } from "@/types/api";

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=400&auto=format&fit=crop";

type BookingAction = "confirm" | "cancel" | "checkin" | "complete";

const ACTION_CALL: Record<BookingAction, (id: number) => Promise<unknown>> = {
  confirm: id => BookingService.confirmBooking(id),
  cancel: id => BookingService.cancelBooking(id),
  checkin: id => BookingService.checkIn(id),
  complete: id => BookingService.complete(id),
};

const ACTION_DONE: Record<BookingAction, string> = {
  confirm: "Đã xác nhận đơn",
  cancel: "Đã từ chối đơn",
  checkin: "Check-in thành công",
  complete: "Check-out thành công, doanh thu đã được cộng vào số dư",
};

function StatCard({ icon, tone, label, value }: { icon: string; tone: string; label: string; value: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
      <div className={`w-12 h-12 ${tone} rounded-xl flex items-center justify-center mb-4`}>
        <span className="material-symbols-outlined">{icon}</span>
      </div>
      <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">{label}</p>
      <h3 className="text-2xl font-black mt-1">{value}</h3>
    </div>
  );
}

export default function BusinessDashboard() {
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
    setBookings(bookingData ?? []);
  }, []);

  useEffect(() => {
    reload()
      .catch(err => {
        console.error("Failed to load dashboard", err);
        toast.error("Không tải được dữ liệu tổng quan");
      })
      .finally(() => setLoading(false));
  }, [reload]);

  const runAction = async (booking: Booking, action: BookingAction) => {
    if (action === "cancel" && !confirm(`Từ chối đơn #${booking.id} của ${booking.userName}?`)) return;
    setBusyId(booking.id);
    try {
      await ACTION_CALL[action](booking.id);
      toast.success(ACTION_DONE[action]);
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Thao tác thất bại, vui lòng thử lại");
    } finally {
      setBusyId(null);
    }
  };

  // Đơn cần xử lý lên đầu: chờ duyệt, sắp nhận phòng, đang lưu trú
  const actionable = bookings
    .map(b => ({ ...b, status: normalizeBookingStatus(b.status) }))
    .filter(b => b.status === "pending" || b.status === "confirmed" || b.status === "checked_in");
  const recent = bookings.slice(0, 5).map(b => ({ ...b, status: normalizeBookingStatus(b.status) }));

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
        <h2 className="text-3xl font-extrabold tracking-tight">Tổng quan</h2>
        <p className="text-slate-500 mt-1">Theo dõi doanh thu, công suất phòng và xử lý đơn đặt phòng.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard icon="payments" tone="bg-blue-100 text-blue-600" label="Doanh thu"
          value={`${(stats?.totalRevenue ?? 0).toLocaleString("vi-VN")} đ`} />
        <StatCard icon="calendar_today" tone="bg-purple-100 text-purple-600" label="Đơn đang hoạt động"
          value={String(stats?.activeBookingsCount ?? 0)} />
        <StatCard icon="bed" tone="bg-amber-100 text-amber-600" label="Tỷ lệ lấp đầy hôm nay"
          value={`${(stats?.occupancyRate ?? 0).toFixed(1)}%`} />
        <StatCard icon="star" tone="bg-rose-100 text-rose-600" label="Điểm đánh giá"
          value={stats?.averageRating ? `${stats.averageRating.toFixed(1)} / 5 (${stats.totalReviews ?? 0})` : "Chưa có"} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-2 space-y-8">
          <section>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xl font-bold">Đơn cần xử lý</h4>
              <Link className="text-primary text-sm font-bold hover:underline" href="/business/checkin-out">Xem tất cả</Link>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {actionable.length === 0 ? (
                <p className="p-8 text-center text-slate-500">Không có đơn nào cần xử lý.</p>
              ) : (
                actionable.map(b => (
                  <div key={b.id} className="p-4 border-b border-slate-100 last:border-b-0 flex flex-wrap items-center gap-4">
                    <div className="flex-1 min-w-[200px]">
                      <p className="text-sm font-bold">#{b.id} · {b.userName}</p>
                      <p className="text-xs text-slate-500">
                        {b.roomName} · {new Date(b.checkIn).toLocaleDateString("vi-VN")} → {new Date(b.checkOut).toLocaleDateString("vi-VN")} · {b.totalPrice.toLocaleString("vi-VN")} đ
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded border ${BOOKING_STATUS_CLASS[b.status]}`}>
                      {BOOKING_STATUS_LABEL[b.status]}
                    </span>
                    <div className="flex gap-2">
                      {b.status === "pending" && (
                        <>
                          <button disabled={busyId === b.id} onClick={() => runAction(b, "confirm")}
                            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-50">
                            Xác nhận
                          </button>
                          <button disabled={busyId === b.id} onClick={() => runAction(b, "cancel")}
                            className="text-xs font-bold px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50">
                            Từ chối
                          </button>
                        </>
                      )}
                      {b.status === "confirmed" && (
                        <button disabled={busyId === b.id} onClick={() => runAction(b, "checkin")}
                          className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50">
                          Check-in
                        </button>
                      )}
                      {b.status === "checked_in" && (
                        <button disabled={busyId === b.id} onClick={() => runAction(b, "complete")}
                          className="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-black disabled:opacity-50">
                          Check-out
                        </button>
                      )}
                    </div>
                  </div>
                ))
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
                  <div key={p.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex gap-6">
                    <div className="w-40 h-28 flex-shrink-0 bg-slate-200 rounded-xl overflow-hidden">
                      <img
                        alt={p.name}
                        className="w-full h-full object-cover"
                        src={getImageUrl(p.imageUrl) || FALLBACK_IMAGE}
                        onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMAGE; }}
                      />
                    </div>
                    <div className="flex-1 py-1">
                      <div className="flex justify-between">
                        <h5 className="text-lg font-bold">{p.name}</h5>
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider h-fit ${
                          p.status === "active" ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"
                        }`}>
                          {p.status === "active" ? "Đang hoạt động" : p.status}
                        </span>
                      </div>
                      <p className="text-slate-500 text-sm flex items-center gap-1 mt-1">
                        <span className="material-symbols-outlined text-sm">location_on</span>
                        {p.city}, {p.district}
                      </p>
                      <div className="flex items-center gap-6 mt-4">
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Loại hình</p>
                          <p className="text-sm font-bold">{p.type}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Số phòng</p>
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

        <div>
          <h4 className="text-xl font-bold mb-4">Đơn gần đây</h4>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {recent.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">Chưa có đơn đặt phòng.</p>
            ) : (
              recent.map(b => (
                <div key={b.id} className="p-4 border-b border-slate-100 last:border-b-0 flex items-center gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-bold">{b.userName || `Khách #${b.userId}`}</p>
                    <p className="text-xs text-slate-500">{b.roomName} · {b.totalPrice.toLocaleString("vi-VN")} đ</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-1 rounded border ${BOOKING_STATUS_CLASS[b.status]}`}>
                    {BOOKING_STATUS_LABEL[b.status]}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}
