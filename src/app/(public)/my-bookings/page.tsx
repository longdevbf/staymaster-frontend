"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { BookingService } from "@/services/booking.service";
import type { Booking, BookingStatus } from "@/types/api";
import { getImageUrl } from "@/lib/image-utils";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { ApiError } from "@/lib/api-client";
import { formatDate, formatVnd } from "@/lib/format";
import { usePublicSettings } from "@/lib/settings";
import { useAuth } from "@/hooks/useAuth";
import { confirmDialog } from "@/components/ui/dialog";
import { ReviewDialog } from "@/components/reviews/ReviewDialog";
import { HoldCountdown, holdDeadline, useHoldRemaining } from "@/components/customer/HoldCountdown";

type Filter = "all" | BookingStatus;
const FILTERS: Filter[] = ["all", "pending", "confirmed", "checked_in", "completed", "cancelled"];
const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1590490359683-658d3d23f972?auto=format&fit=crop&w=800&q=80";

export default function MyBookingsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [reviewing, setReviewing] = useState<Booking | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      router.replace(`/login?next=${encodeURIComponent("/my-bookings")}`);
      return;
    }
    let alive = true;
    BookingService.getMyBookings()
      .then(list => alive && setBookings(list))
      .catch(error => {
        console.error("Failed to load bookings:", error);
        toast.error(error instanceof ApiError ? error.message : "Không tải được danh sách đơn đặt phòng");
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [authLoading, userId, router]);

  const counts = bookings.reduce<Record<string, number>>((acc, b) => {
    const s = normalizeBookingStatus(b.status);
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {});
  const filteredBookings = bookings.filter(b => filter === "all" || normalizeBookingStatus(b.status) === filter);

  const patch = (id: number, changes: Partial<Booking>) =>
    setBookings(prev => prev.map(b => (b.id === id ? { ...b, ...changes } : b)));

  const handleInvoice = async (booking: Booking) => {
    setDownloadingId(booking.id);
    try {
      await BookingService.downloadInvoice(booking.id);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Không tải được hoá đơn");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCancel = async (booking: Booking) => {
    const ok = await confirmDialog({
      title: `Huỷ đơn #${booking.id}?`,
      message: `${booking.roomName} · ${formatDate(booking.checkIn)} – ${formatDate(booking.checkOut)}.\nĐơn chưa thanh toán nên bạn không mất phí.`,
      confirmText: "Huỷ đơn",
      cancelText: "Giữ đơn",
      danger: true,
    });
    if (!ok) return;
    setCancellingId(booking.id);
    try {
      const updated = await BookingService.cancelBooking(booking.id);
      patch(booking.id, { status: updated.status ?? "cancelled" });
      toast.success("Đã huỷ đơn đặt phòng");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Không huỷ được đơn, vui lòng thử lại");
    } finally {
      setCancellingId(null);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  return (
    <main className="max-w-7xl mx-auto py-10 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Đơn đặt phòng của tôi</h1>
          <p className="text-slate-500 font-medium">Quản lý các chuyến đi và lịch sử lưu trú của bạn</p>
        </div>

        <div className="flex p-1 bg-slate-100 rounded-2xl overflow-x-auto no-scrollbar max-w-full">
          {FILTERS.map(f => {
            const n = f === "all" ? bookings.length : counts[f] ?? 0;
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                  filter === f ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {f === "all" ? "Tất cả" : BOOKING_STATUS_LABEL[f]}
                {n > 0 && <span className="ml-1.5 text-xs text-slate-400">{n}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40">
          <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-slate-500 font-bold">Đang tải danh sách đơn đặt phòng...</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-6 text-center bg-white rounded-[2.5rem] border-2 border-dashed border-slate-200">
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-4xl text-slate-300">event_busy</span>
          </div>
          <h3 className="text-xl font-black text-slate-900 mb-2">
            {bookings.length === 0 ? "Chưa có đơn đặt phòng nào" : "Không có đơn nào ở mục này"}
          </h3>
          <p className="text-slate-500 font-medium mb-8">Hãy khám phá các địa điểm tuyệt vời và bắt đầu chuyến đi của bạn</p>
          <Link href="/discovery" className="px-8 py-3 bg-primary text-white rounded-2xl font-black shadow-lg shadow-primary/20 hover:scale-105 transition-transform active:scale-95">
            Khám phá ngay
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredBookings.map(booking => (
            <BookingCard
              key={booking.id}
              booking={booking}
              cancelling={cancellingId === booking.id}
              downloading={downloadingId === booking.id}
              onCancel={() => handleCancel(booking)}
              onInvoice={() => handleInvoice(booking)}
              onReview={() => setReviewing(booking)}
            />
          ))}
        </div>
      )}

      {reviewing && (
        <ReviewDialog
          bookingId={reviewing.id}
          roomName={reviewing.roomName}
          onClose={() => setReviewing(null)}
          onDone={review => {
            patch(reviewing.id, { reviewId: review.id, reviewStars: review.stars });
            setReviewing(null);
          }}
        />
      )}
    </main>
  );
}

function BookingCard({
  booking,
  cancelling,
  downloading,
  onCancel,
  onInvoice,
  onReview,
}: {
  booking: Booking;
  cancelling: boolean;
  downloading: boolean;
  onCancel: () => void;
  onInvoice: () => void;
  onReview: () => void;
}) {
  const settings = usePublicSettings();
  const status = normalizeBookingStatus(booking.status);
  const deadline = status === "pending" ? holdDeadline(booking, settings.paymentHoldMinutes) : null;
  const { expired } = useHoldRemaining(deadline);
  const detailHref = `/my-bookings/${booking.id}`;

  return (
    <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300 group">
      <div className="flex flex-col md:flex-row">
        <Link href={detailHref} className="block w-full md:w-72 h-48 md:h-auto relative overflow-hidden shrink-0">
          <img
            src={getImageUrl(booking.roomImage) || FALLBACK_IMAGE}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
            alt={booking.roomName}
            onError={e => {
              (e.target as HTMLImageElement).src = FALLBACK_IMAGE;
            }}
          />
          <div className="absolute top-4 left-4">
            <span className={`px-3 py-1.5 rounded-xl border text-xs font-bold shadow-lg backdrop-blur-md ${BOOKING_STATUS_CLASS[status]}`}>
              {BOOKING_STATUS_LABEL[status]}
            </span>
          </div>
        </Link>

        <div className="flex-1 min-w-0 p-5 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap justify-between items-start gap-4 mb-4">
              <div className="min-w-0">
                <Link href={detailHref} className="text-xl font-black text-slate-900 hover:text-primary transition-colors">
                  {booking.roomName}
                </Link>
                <p className="text-slate-500 text-xs font-bold mt-1">
                  {[booking.propertyName, `Mã đơn #${booking.id}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-black text-slate-900">{formatVnd(booking.totalPrice)}</p>
                <p className="text-xs font-bold text-slate-400">Tổng chi trả</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 p-4 sm:p-6 bg-slate-50 rounded-2xl border border-slate-100">
              <Info label="Nhận phòng" value={formatDate(booking.checkIn)} />
              <Info label="Trả phòng" value={formatDate(booking.checkOut)} />
              <Info label="Số đêm" value={`${booking.nights} đêm`} />
              <Info label="Ngày đặt" value={formatDate(booking.createdAt)} />
            </div>

            {status === "pending" && <HoldCountdown deadline={deadline} className="mt-4" />}
          </div>

          <div className="mt-6 flex flex-wrap gap-3 items-center justify-between">
            <Link href={detailHref} className="text-sm font-bold text-primary hover:underline flex items-center gap-1.5">
              <span className="material-symbols-outlined text-lg">receipt_long</span>
              Xem chi tiết
            </Link>

            <div className="flex flex-wrap gap-2 sm:gap-3">
              {status === "completed" &&
                (booking.reviewId ? (
                  <span className="px-4 py-2.5 rounded-xl bg-amber-50 text-amber-700 text-sm font-bold flex items-center gap-1">
                    Đã đánh giá
                    <span className="material-symbols-outlined text-base text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    {booking.reviewStars ?? ""}
                  </span>
                ) : (
                  <button
                    onClick={onReview}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 text-slate-900 text-sm font-bold hover:bg-amber-300 transition-colors flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-base">rate_review</span>
                    Viết đánh giá
                  </button>
                ))}
              {status === "completed" && (
                <button
                  onClick={onInvoice}
                  disabled={downloading}
                  className="px-4 py-2.5 rounded-xl border-2 border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50 transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">picture_as_pdf</span>
                  {downloading ? "Đang tải..." : "Hoá đơn PDF"}
                </button>
              )}
              {status === "pending" && (
                <button
                  onClick={onCancel}
                  disabled={cancelling}
                  className="px-4 py-2.5 rounded-xl border-2 border-red-100 text-red-500 text-sm font-bold hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  {cancelling ? "Đang huỷ..." : "Huỷ đơn"}
                </button>
              )}
              {status === "pending" && !expired && (
                <Link
                  href={`/booking/payment?bookingId=${booking.id}`}
                  className="px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors flex items-center gap-1.5 shadow-lg shadow-primary/20"
                >
                  <span className="material-symbols-outlined text-base">qr_code_2</span>
                  Thanh toán
                </Link>
              )}
              {(status === "cancelled" || (status === "pending" && expired)) && (
                <Link
                  href={`/rooms/${booking.roomId}`}
                  className="px-4 py-2.5 rounded-xl border-2 border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50 transition-colors"
                >
                  Đặt lại
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-bold text-slate-400 mb-1">{label}</p>
      <p className="text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}
