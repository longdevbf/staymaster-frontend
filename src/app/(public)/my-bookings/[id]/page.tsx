"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import type { Booking } from "@/types/api";
import { BookingService } from "@/services/booking.service";
import { InboxService } from "@/services/inbox.service";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api-client";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { formatDate, formatDateTime } from "@/lib/format";
import { getImageUrl } from "@/lib/image-utils";
import { usePublicSettings } from "@/lib/settings";
import { openConversation } from "@/lib/chat-events";
import { confirmDialog, promptDialog } from "@/components/ui/dialog";
import { ReviewDialog } from "@/components/reviews/ReviewDialog";
import { HoldCountdown, holdDeadline, useHoldRemaining } from "@/components/customer/HoldCountdown";
import { BookingPriceRows } from "@/components/customer/PriceRows";
import { LocationCard } from "@/components/customer/LocationCard";

type Query = Record<string, string | string[] | undefined>;
const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1590490359683-658d3d23f972?auto=format&fit=crop&w=800&q=80";

export default function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}) {
  const { id } = use(params);
  const query = use(searchParams);
  const bookingId = Number(id);
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading: authLoading } = useAuth();
  const settings = usePublicSettings();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Link từ email / thông báo: /my-bookings/12?review=1 mở sẵn hộp đánh giá
  const [reviewOpen, setReviewOpen] = useState(() => query.review === "1");
  const [busy, setBusy] = useState<"cancel" | "invoice" | "message" | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      const next = query.review === "1" ? `${pathname}?review=1` : pathname;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    let alive = true;
    BookingService.getBooking(bookingId)
      .then(b => alive && setBooking(b))
      .catch(err => {
        if (!alive) return;
        setError(
          err instanceof ApiError && err.status === 403
            ? "Đơn này thuộc tài khoản khác. Hãy đăng nhập đúng tài khoản đã đặt phòng."
            : err instanceof ApiError && (err.status === 404 || err.status === 400)
              ? "Không tìm thấy đơn đặt phòng này."
              : err instanceof ApiError
                ? err.message
                : "Không tải được đơn đặt phòng, vui lòng thử lại.",
        );
      });
    return () => {
      alive = false;
    };
  }, [authLoading, userId, bookingId, router, pathname, query.review]);

  const status = booking ? normalizeBookingStatus(booking.status) : null;
  const deadline = booking && status === "pending" ? holdDeadline(booking, settings.paymentHoldMinutes) : null;
  const { expired } = useHoldRemaining(deadline);

  if (error) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <span className="material-symbols-outlined text-5xl text-slate-300">receipt_long</span>
        <h1 className="mt-3 text-2xl font-black text-slate-900">Không mở được đơn</h1>
        <p className="mt-2 text-slate-500">{error}</p>
        <Link href="/my-bookings" className="mt-6 inline-block rounded-2xl bg-primary px-6 py-3 font-bold text-white hover:bg-primary/90">
          Đơn đặt phòng của tôi
        </Link>
      </main>
    );
  }

  if (!booking || !status) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  const cancel = async () => {
    const ok = await confirmDialog({
      title: `Huỷ đơn #${booking.id}?`,
      message: "Đơn chưa thanh toán nên bạn không mất phí. Phòng sẽ được mở lại cho khách khác.",
      confirmText: "Huỷ đơn",
      cancelText: "Giữ đơn",
      danger: true,
    });
    if (!ok) return;
    setBusy("cancel");
    try {
      const updated = await BookingService.cancelBooking(booking.id);
      setBooking(updated?.id ? updated : { ...booking, status: "cancelled" });
      toast.success("Đã huỷ đơn đặt phòng");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không huỷ được đơn, vui lòng thử lại");
    } finally {
      setBusy(null);
    }
  };

  const invoice = async () => {
    setBusy("invoice");
    try {
      await BookingService.downloadInvoice(booking.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được hoá đơn");
    } finally {
      setBusy(null);
    }
  };

  const messageHost = async () => {
    const text = await promptDialog({
      title: "Nhắn chủ nhà",
      message: "Chủ nhà trả lời trong khung chat ở góc dưới màn hình, bạn nhận thông báo khi có trả lời.",
      label: "Tin nhắn",
      defaultValue: `Đơn #${booking.id} (${formatDate(booking.checkIn)} – ${formatDate(booking.checkOut)}): `,
      multiline: true,
      required: true,
      maxLength: 2000,
      confirmText: "Gửi",
    });
    if (text === null) return;
    setBusy("message");
    try {
      const res = await InboxService.ask(booking.roomId, text);
      toast.success(res.message || "Đã gửi tin nhắn cho chủ nhà");
      openConversation(res.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không gửi được tin nhắn");
    } finally {
      setBusy(null);
    }
  };

  const image = getImageUrl(booking.roomImage) || FALLBACK_IMAGE;
  const canReview = status === "completed" && !booking.reviewId;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <Link href="/my-bookings" className="inline-flex items-center gap-1 text-sm font-bold text-slate-500 hover:text-primary">
        <span className="material-symbols-outlined text-lg">arrow_back</span>
        Đơn đặt phòng của tôi
      </Link>

      <div className="mt-4 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-black text-slate-900">Đơn #{booking.id}</h1>
            <span className={`px-3 py-1 rounded-xl border text-xs font-bold ${BOOKING_STATUS_CLASS[status]}`}>{BOOKING_STATUS_LABEL[status]}</span>
          </div>
          {booking.createdAt && <p className="mt-1 text-sm text-slate-500">Đặt lúc {formatDateTime(booking.createdAt)}</p>}
        </div>
        {status === "pending" && <HoldCountdown deadline={deadline} />}
      </div>

      {/* Việc cần làm theo trạng thái */}
      {status === "pending" && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-medium text-amber-800">
            {expired
              ? "Đã hết thời gian giữ phòng. Đơn sẽ tự huỷ; bạn đừng chuyển khoản cho đơn này nữa."
              : "Đơn chưa thanh toán. Chuyển khoản qua VietQR để chủ nhà giữ phòng cho bạn."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={cancel} disabled={busy === "cancel"}
              className="rounded-2xl border-2 border-red-100 bg-white px-4 py-2.5 text-sm font-bold text-red-500 hover:bg-red-50 disabled:opacity-50">
              {busy === "cancel" ? "Đang huỷ..." : "Huỷ đơn"}
            </button>
            {expired ? (
              <Link href={`/rooms/${booking.roomId}`} className="rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-primary/90">
                Chọn lại ngày
              </Link>
            ) : (
              <Link href={`/booking/payment?bookingId=${booking.id}`}
                className="flex items-center gap-1.5 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-primary/90">
                <span className="material-symbols-outlined text-base">qr_code_2</span>
                Thanh toán
              </Link>
            )}
          </div>
        </div>
      )}
      {status === "cancelled" && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-red-100 bg-red-50 p-5">
          <p className="text-sm font-medium text-red-700">Đơn này đã huỷ. Nếu phòng còn trống, bạn có thể đặt lại.</p>
          <Link href={`/rooms/${booking.roomId}`} className="rounded-2xl bg-white px-5 py-2.5 text-center text-sm font-bold text-slate-700 border border-slate-200 hover:bg-slate-50">
            Xem phòng và đặt lại
          </Link>
        </div>
      )}
      {status === "completed" && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-green-100 bg-green-50 p-5">
          <p className="text-sm font-medium text-green-800">
            {booking.reviewId
              ? `Cảm ơn bạn đã ở và đánh giá ${booking.reviewStars ?? ""}★.`
              : "Chuyến đi đã kết thúc. Bạn thấy chỗ ở thế nào? Đánh giá giúp khách sau chọn phòng dễ hơn."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={invoice} disabled={busy === "invoice"}
              className="flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              <span className="material-symbols-outlined text-base">picture_as_pdf</span>
              {busy === "invoice" ? "Đang tải..." : "Hoá đơn PDF"}
            </button>
            {canReview && (
              <button onClick={() => setReviewOpen(true)}
                className="flex items-center gap-1.5 rounded-2xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-900 hover:bg-amber-300">
                <span className="material-symbols-outlined text-base">rate_review</span>
                Viết đánh giá
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Link href={`/rooms/${booking.roomId}`} className="group block overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="h-48 sm:h-64 overflow-hidden bg-slate-100">
              <img src={image} alt={booking.roomName} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                onError={e => { (e.target as HTMLImageElement).src = FALLBACK_IMAGE; }} />
            </div>
            <div className="p-5">
              <p className="text-xl font-black text-slate-900 group-hover:text-primary">{booking.roomName}</p>
              <p className="text-sm font-medium text-slate-500">
                {[booking.propertyName, booking.roomCode ? `Mã phòng ${booking.roomCode}` : null].filter(Boolean).join(" · ")}
              </p>
            </div>
          </Link>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-black text-slate-900">Lịch lưu trú</h2>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              <Info label="Nhận phòng" value={formatDate(booking.checkIn)} sub={`Từ ${booking.checkInTime || "14:00"}`} />
              <Info label="Trả phòng" value={formatDate(booking.checkOut)} sub={`Trước ${booking.checkOutTime || "12:00"}`} />
              <Info label="Số đêm" value={`${booking.nights} đêm`} />
              <Info label="Số khách" value={`${booking.guestCount ?? 1} khách`} />
            </div>
            {booking.note && (
              <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-500">Ghi chú của bạn</p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{booking.note}</p>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-black text-slate-900">Vị trí</h2>
            <LocationCard lat={booking.latitude} lng={booking.longitude} address={booking.propertyAddress}
              title={booking.propertyName || booking.roomName} mapClassName="h-64" />
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-black text-slate-900">Chi tiết giá</h2>
            <BookingPriceRows booking={booking} />
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-black text-slate-900">Chủ nhà</h2>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <span className="material-symbols-outlined">person</span>
              </span>
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-900">{booking.hostName || booking.propertyName || "Chủ nhà"}</p>
                {booking.hostPhone ? (
                  <a href={`tel:${booking.hostPhone.replace(/\s+/g, "")}`} className="text-sm font-bold text-primary hover:underline">
                    {booking.hostPhone}
                  </a>
                ) : (
                  <p className="text-xs text-slate-500">Số điện thoại hiện khi đơn đã xác nhận.</p>
                )}
              </div>
            </div>
            <button onClick={messageHost} disabled={busy === "message"}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50">
              <span className="material-symbols-outlined text-lg">chat</span>
              {busy === "message" ? "Đang gửi..." : "Nhắn chủ nhà"}
            </button>
          </section>
        </aside>
      </div>

      {reviewOpen && canReview && (
        <ReviewDialog
          bookingId={booking.id}
          roomName={booking.roomName}
          onClose={() => setReviewOpen(false)}
          onDone={review => {
            setBooking({ ...booking, reviewId: review.id, reviewStars: review.stars });
            setReviewOpen(false);
          }}
        />
      )}
    </main>
  );
}

function Info({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="mb-1 text-xs font-bold text-slate-400">{label}</p>
      <p className="text-sm font-bold text-slate-900">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}
