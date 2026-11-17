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

type Group = "upcoming" | "completed" | "cancelled" | "all";
const GROUPS: { key: Group; label: string; statuses: BookingStatus[] | null }[] = [
  { key: "upcoming", label: "Sắp tới", statuses: ["pending", "confirmed", "checked_in"] },
  { key: "completed", label: "Đã ở", statuses: ["completed"] },
  { key: "cancelled", label: "Đã huỷ", statuses: ["cancelled"] },
  { key: "all", label: "Tất cả", statuses: null },
];
// Trong "Sắp tới": đang ở trước, rồi đơn cần thanh toán, rồi theo ngày nhận phòng
const UPCOMING_ORDER: Partial<Record<BookingStatus, number>> = { checked_in: 0, pending: 1, confirmed: 2 };
const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1590490359683-658d3d23f972?auto=format&fit=crop&w=800&q=80";

export default function MyBookingsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<Group | null>(null);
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

  const inGroup = (b: Booking, g: Group) => {
    const statuses = GROUPS.find(x => x.key === g)?.statuses;
    return !statuses || statuses.includes(normalizeBookingStatus(b.status));
  };
  const counts = Object.fromEntries(GROUPS.map(g => [g.key, bookings.filter(b => inGroup(b, g.key)).length])) as Record<Group, number>;
  // Mặc định mở "Sắp tới" nếu có chuyến sắp đi, không thì "Tất cả"
  const group: Group = picked ?? (loading || counts.upcoming > 0 ? "upcoming" : "all");
  const filteredBookings = bookings
    .filter(b => inGroup(b, group))
    .sort((a, b) => {
      if (group === "upcoming") {
        const pa = UPCOMING_ORDER[normalizeBookingStatus(a.status)] ?? 9;
        const pb = UPCOMING_ORDER[normalizeBookingStatus(b.status)] ?? 9;
        return pa - pb || a.checkIn.localeCompare(b.checkIn);
      }
      return (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || b.id - a.id;
    });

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
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Đơn đặt phòng của tôi</h1>
          <p className="text-slate-500 font-medium">Chuyến sắp tới và lịch sử lưu trú của bạn</p>
        </div>

        <div role="tablist" className="flex p-1 bg-slate-100 rounded-2xl overflow-x-auto no-scrollbar max-w-full">
          {GROUPS.map(g => (
            <button
              key={g.key}
              role="tab"
              aria-selected={group === g.key}
              onClick={() => setPicked(g.key)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                group === g.key ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {g.label}
              {counts[g.key] > 0 && <span className="ml-1.5 text-xs text-slate-400">{counts[g.key]}</span>}
            </button>
          ))}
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
        <div className="grid grid-cols-1 gap-3">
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
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow group">
      <div className="flex gap-4 p-3 sm:p-4">
        <Link href={detailHref} className="relative block h-24 w-24 sm:h-28 sm:w-40 shrink-0 overflow-hidden rounded-xl bg-slate-100">
          <img
            src={getImageUrl(booking.roomImage) || FALLBACK_IMAGE}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            alt={booking.roomName}
            onError={e => {
              (e.target as HTMLImageElement).src = FALLBACK_IMAGE;
            }}
          />
        </Link>

        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${BOOKING_STATUS_CLASS[status]}`}>
                  {BOOKING_STATUS_LABEL[status]}
                </span>
                <span className="text-xs font-bold text-slate-400">#{booking.id}</span>
              </div>
              <Link href={detailHref} className="mt-1 block truncate text-base sm:text-lg font-black text-slate-900 hover:text-primary transition-colors">
                {booking.roomName}
              </Link>
              {booking.propertyName && <p className="truncate text-xs font-bold text-slate-500">{booking.propertyName}</p>}
            </div>
            <div className="hidden sm:block text-right shrink-0">
              <p className="text-lg font-black text-slate-900">{formatVnd(booking.totalPrice)}</p>
              <p className="text-[11px] font-bold text-slate-400">Tổng chi trả</p>
            </div>
          </div>

          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-slate-700">
            <span className="material-symbols-outlined text-base text-slate-400">calendar_month</span>
            {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)}
            <span className="hidden sm:inline font-medium text-slate-400">· {booking.nights} đêm</span>
          </p>
          <p className="sm:hidden mt-1 text-sm">
            <span className="font-medium text-slate-400">{booking.nights} đêm · </span>
            <span className="font-black text-slate-900">{formatVnd(booking.totalPrice)}</span>
          </p>
        </div>
      </div>

      {status === "pending" && <HoldCountdown deadline={deadline} className="mx-3 sm:mx-4 mb-3" />}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-3 sm:px-4 py-2.5">
        <Link href={detailHref} className="text-sm font-bold text-primary hover:underline flex items-center gap-1">
          <span className="material-symbols-outlined text-lg">receipt_long</span>
          Chi tiết
        </Link>

        <div className="flex flex-wrap gap-2">
          {status === "completed" &&
            (booking.reviewId ? (
              <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-sm font-bold flex items-center gap-1">
                Đã đánh giá
                <span className="material-symbols-outlined text-base text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                {booking.reviewStars ?? ""}
              </span>
            ) : (
              <button
                onClick={onReview}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-900 text-sm font-bold hover:bg-amber-300 transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-base">rate_review</span>
                Viết đánh giá
              </button>
            ))}
          {status === "completed" && (
            <button
              onClick={onInvoice}
              disabled={downloading}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 transition-colors disabled:opacity-50 flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-base">picture_as_pdf</span>
              {downloading ? "Đang tải..." : "Hoá đơn"}
            </button>
          )}
          {status === "pending" && (
            <button
              onClick={onCancel}
              disabled={cancelling}
              className="px-3 py-1.5 rounded-lg border border-red-100 bg-white text-red-500 text-sm font-bold hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              {cancelling ? "Đang huỷ..." : "Huỷ đơn"}
            </button>
          )}
          {status === "pending" && !expired && (
            <Link
              href={`/booking/payment?bookingId=${booking.id}`}
              className="px-4 py-1.5 rounded-lg bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-base">qr_code_2</span>
              Thanh toán
            </Link>
          )}
          {(status === "cancelled" || (status === "pending" && expired)) && (
            <Link
              href={`/rooms/${booking.roomId}`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 transition-colors"
            >
              Đặt lại
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
