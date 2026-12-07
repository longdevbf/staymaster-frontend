"use client";

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Booking, PriceQuote, Room } from '@/types/api';
import { RoomService } from '@/services/room.service';
import { BookingService } from '@/services/booking.service';
import { PaymentService, BankInfo } from '@/services/payment.service';
import { useAuth } from '@/hooks/useAuth';
import { getImageUrl } from '@/lib/image-utils';
import { ApiError } from '@/lib/api-client';
import { normalizeBookingStatus } from '@/lib/booking-status';
import { formatDate, formatVnd, isoDay, nightsBetween } from '@/lib/format';
import { usePublicSettings } from '@/lib/settings';
import { BookingPriceRows, QuoteRows } from '@/components/customer/PriceRows';
import { formatCountdown, holdDeadline, useHoldRemaining } from '@/components/customer/HoldCountdown';

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1566073771259-6a8506099945?ixlib=rb-4.0.3&auto=format&fit=crop&w=1470&q=80";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const Spinner = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full"></div>
  </div>
);

function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading: authLoading } = useAuth();
  const settings = usePublicSettings();

  const search = searchParams.toString();
  const bookingParam = Number(searchParams.get('bookingId')) || null;
  const roomIdParam = Number(searchParams.get('roomId')) || null;
  const checkInParam = searchParams.get('checkIn') ?? '';
  const checkOutParam = searchParams.get('checkOut') ?? '';
  const guestsParam = Math.max(1, Math.floor(Number(searchParams.get('guests'))) || 1);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loadError, setLoadError] = useState<{ id: number; message: string } | null>(null);
  const [room, setRoom] = useState<{ id: number; room: Room | null } | null>(null);
  const [quoteState, setQuoteState] = useState<{ key: string; quote?: PriceQuote; error?: string } | null>(null);
  const [bank, setBank] = useState<BankInfo | null>(null);
  const [bankError, setBankError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);

  const userId = user?.id ?? null;
  const isBookingMode = !!bookingParam || !!booking;

  // Chưa đăng nhập: sang trang đăng nhập rồi quay lại đúng trang này
  useEffect(() => {
    if (authLoading || userId) return;
    router.replace(`/login?next=${encodeURIComponent(search ? `${pathname}?${search}` : pathname)}`);
  }, [authLoading, userId, router, pathname, search]);

  // Đặt mới mà thiếu phòng: về trang tìm phòng
  useEffect(() => {
    if (!bookingParam && !roomIdParam && !booking) router.replace('/discovery');
  }, [bookingParam, roomIdParam, booking, router]);

  useEffect(() => {
    PaymentService.getBankInfo().then(setBank).catch(() => setBankError(true));
  }, []);

  // Mở lại đơn đã tạo: /booking/payment?bookingId=12
  const loadedId = booking?.id ?? null;
  useEffect(() => {
    if (!bookingParam || !userId || loadedId === bookingParam) return;
    let alive = true;
    BookingService.getBooking(bookingParam)
      .then(b => alive && setBooking(b))
      .catch(err => {
        if (!alive) return;
        const message = err instanceof ApiError && err.status === 403
          ? 'Đơn này thuộc tài khoản khác. Hãy đăng nhập đúng tài khoản đã đặt phòng.'
          : err instanceof ApiError && err.status === 404
            ? 'Không tìm thấy đơn đặt phòng này.'
            : err instanceof ApiError ? err.message : 'Không tải được đơn đặt phòng.';
        setLoadError({ id: bookingParam, message });
      });
    return () => {
      alive = false;
    };
  }, [bookingParam, userId, loadedId]);

  // Thông tin phòng (ảnh, địa chỉ)
  const roomId = booking?.roomId ?? (bookingParam ? null : roomIdParam);
  useEffect(() => {
    if (!roomId) return;
    let alive = true;
    RoomService.getRoomById(roomId)
      .then(r => alive && setRoom({ id: roomId, room: r }))
      .catch(() => alive && setRoom({ id: roomId, room: null }));
    return () => {
      alive = false;
    };
  }, [roomId]);

  // Ngày của đơn (đã tạo) hoặc ngày khách vừa chọn
  const checkIn = booking ? booking.checkIn.slice(0, 10) : checkInParam;
  const checkOut = booking ? booking.checkOut.slice(0, 10) : checkOutParam;
  const guests = booking ? booking.guestCount ?? 1 : guestsParam;
  const datesValid = DAY_RE.test(checkIn) && DAY_RE.test(checkOut) && checkOut > checkIn && (!!booking || checkIn >= isoDay(0));

  // Báo giá: tiền phòng (có giá cuối tuần), phí dịch vụ, thuế
  const quoteKey = roomId && datesValid && (!isBookingMode || booking) ? `${roomId}|${checkIn}|${checkOut}` : '';
  useEffect(() => {
    if (!quoteKey) return;
    let alive = true;
    const [rid, ci, co] = quoteKey.split('|');
    BookingService.quote(Number(rid), ci, co)
      .then(quote => alive && setQuoteState({ key: quoteKey, quote }))
      .catch(err => alive && setQuoteState({ key: quoteKey, error: err instanceof ApiError ? err.message : 'Không tính được giá' }));
    return () => {
      alive = false;
    };
  }, [quoteKey]);
  const currentQuote = quoteKey && quoteState?.key === quoteKey ? quoteState : null;
  const quote = currentQuote?.quote;

  const status = booking ? normalizeBookingStatus(booking.status) : null;
  const deadline = booking && status === 'pending' ? holdDeadline(booking, settings.paymentHoldMinutes) : null;
  const { remaining, expired } = useHoldRemaining(deadline);

  // Hỏi trạng thái thanh toán mỗi 3 giây khi đơn còn chờ; hết giờ giữ phòng thì hỏi lần cuối rồi dừng
  const pollId = booking && status === 'pending' ? booking.id : null;
  useEffect(() => {
    if (!pollId) return;
    let alive = true;
    if (expired) {
      BookingService.syncPayment(pollId).then(b => alive && setBooking(b)).catch(() => {});
      return () => {
        alive = false;
      };
    }
    const interval = setInterval(async () => {
      try {
        // Backend hỏi SePay rồi trả về trạng thái mới nhất của đơn
        const b = await BookingService.syncPayment(pollId);
        if (alive) setBooking(b);
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 3000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [pollId, expired]);

  const handleConfirm = async () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`${pathname}?${search}`)}`);
      return;
    }
    if (!roomIdParam) return;
    setSubmitting(true);
    try {
      const res = await BookingService.createBooking({
        roomId: roomIdParam,
        checkIn: checkInParam,
        checkOut: checkOutParam,
        guestCount: guestsParam,
        isDeposit: false,
      });
      setBooking(res);
      // Tải lại trang vẫn giữ được mã QR của đơn
      router.replace(`/booking/payment?bookingId=${res.id}`, { scroll: false });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không đặt được phòng, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user) return <Spinner />;

  if (isBookingMode && !booking) {
    if (loadError && loadError.id === bookingParam) {
      return (
        <main className="max-w-xl mx-auto px-4 py-20 text-center">
          <span className="material-symbols-outlined text-5xl text-slate-300">receipt_long</span>
          <h1 className="mt-3 text-2xl font-black text-slate-900">Không mở được đơn</h1>
          <p className="mt-2 text-slate-500">{loadError.message}</p>
          <Link href="/my-bookings" className="mt-6 inline-block rounded-2xl bg-primary px-6 py-3 font-bold text-white hover:bg-primary/90">
            Đơn đặt phòng của tôi
          </Link>
        </main>
      );
    }
    return <Spinner />;
  }

  const roomData = room && room.id === roomId ? room.room : null;
  if (!isBookingMode && !room) return <Spinner />;
  if (!isBookingMode && !roomData) return <div className="p-20 text-center font-bold">Không tìm thấy phòng.</div>;

  const name = roomData?.name ?? booking?.roomName ?? 'Phòng';
  const propertyName = roomData?.propertyName ?? booking?.propertyName;
  const address = roomData?.fullAddress || roomData?.propertyLocation || booking?.propertyAddress;
  const image = getImageUrl(roomData?.mainImageUrl ?? booking?.roomImage) || FALLBACK_IMAGE;
  const nights = booking?.nights ?? quote?.nights ?? nightsBetween(checkIn, checkOut);
  const roomPage = `/rooms/${roomId ?? ''}`;

  // Đơn đã có: dùng báo giá nếu khớp tổng tiền của đơn (để hiện đêm cuối tuần, %), không thì dùng số liệu của đơn
  const priceBlock = booking
    ? quote && Math.round(quote.total) === Math.round(booking.totalPrice)
      ? <QuoteRows quote={quote} />
      : <BookingPriceRows booking={booking} />
    : quote
      ? <QuoteRows quote={quote} />
      : currentQuote?.error
        ? <p className="text-sm font-bold text-red-600">{currentQuote.error}</p>
        : datesValid
          ? <div className="space-y-3">{[0, 1, 2, 3].map(i => <div key={i} className="h-4 animate-pulse rounded bg-slate-100" />)}</div>
          : null;

  const amountDue = booking ? booking.deposit ?? booking.totalPrice : quote?.total ?? 0;
  const paid = status === 'confirmed' || status === 'checked_in' || status === 'completed';
  const transferContent = booking ? `BK${booking.id}` : '';
  const qrUrl = bank && booking
    ? `https://qr.sepay.vn/img?acc=${encodeURIComponent(bank.accountNumber)}&bank=${encodeURIComponent(bank.bankId)}&amount=${Math.round(amountDue)}&des=${transferContent}`
    : "";

  const title = paid ? 'Đặt phòng thành công' : status === 'cancelled' ? 'Đơn đã huỷ' : 'Xác nhận và thanh toán';
  const subtitle = paid
    ? `Đơn #${booking!.id} đã được xác nhận. Hẹn gặp bạn tại ${propertyName || 'cơ sở lưu trú'}.`
    : status === 'cancelled'
      ? `Đơn #${booking!.id} không còn hiệu lực.`
      : `Chỉ còn một bước nữa để đặt phòng tại ${propertyName || 'cơ sở lưu trú'}.`;

  return (
    <main className="flex flex-1 justify-center py-8 px-4 md:px-10">
      <div className="max-w-[1100px] w-full flex flex-col md:flex-row gap-8">
        {/* Thông tin đặt phòng */}
        <div className="flex-1 min-w-0 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-primary text-sm font-bold">
              <span className="material-symbols-outlined text-base">lock</span> Thanh toán an toàn
            </div>
            <h1 className="text-slate-900 text-3xl sm:text-4xl font-black leading-tight tracking-tight">{title}</h1>
            <p className="text-slate-500 text-base">{subtitle}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex gap-4 items-start mb-6">
              <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0">
                <img
                  alt={name}
                  className="w-full h-full object-cover bg-slate-100"
                  src={image}
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMAGE; }}
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-lg text-slate-900 leading-tight">{name}</h3>
                {propertyName && <p className="text-sm font-medium text-slate-600 mt-0.5">{propertyName}</p>}
                {address && (
                  <p className="text-slate-500 text-sm flex items-start gap-1 mt-1">
                    <span className="material-symbols-outlined text-sm mt-0.5">location_on</span> {address}
                  </p>
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <h4 className="font-black text-slate-900 text-sm mb-4">Chi tiết chuyến đi</h4>
              <div className="grid grid-cols-2 gap-y-5 gap-x-6">
                <Detail label="Nhận phòng" value={formatDate(checkIn)} sub={`Từ ${booking?.checkInTime || roomData?.checkInTime || '14:00'}`} />
                <Detail label="Trả phòng" value={formatDate(checkOut)} sub={`Trước ${booking?.checkOutTime || roomData?.checkOutTime || '12:00'}`} />
                <Detail label="Số đêm" value={nights ? `${nights} đêm` : '—'} />
                <Detail label="Số khách" value={`${guests} khách`} />
                {booking && <Detail label="Mã đơn" value={`#${booking.id}`} />}
                {roomData?.roomType && <Detail label="Loại phòng" value={roomData.roomType} />}
              </div>
            </div>
          </div>

          {!paid && status !== 'cancelled' && (
            <div className="flex items-start gap-4 p-4 bg-primary/5 rounded-2xl border border-primary/20">
              <span className="material-symbols-outlined text-primary">info</span>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Đơn được xác nhận tự động</h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Sau khi chuyển khoản đúng số tiền và nội dung, đơn tự chuyển sang &quot;Đã xác nhận&quot; và bạn nhận thông báo trên StayMaster.
                  Phòng được giữ cho bạn {quote?.paymentHoldMinutes ?? settings.paymentHoldMinutes} phút kể từ lúc đặt; quá thời gian này đơn tự huỷ.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Giá và thanh toán */}
        <div className="w-full md:w-[420px] shrink-0">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden md:sticky md:top-24">
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-xl font-bold text-slate-900 mb-4">Chi tiết giá</h3>
              {priceBlock}
            </div>

            <div className="p-6">
              {!booking ? (
                !datesValid ? (
                  <div className="text-center space-y-4">
                    <p className="p-4 bg-amber-50 text-amber-800 rounded-2xl text-sm">Ngày nhận / trả phòng chưa hợp lệ hoặc đã qua. Bạn chọn lại ngày giúp nhé.</p>
                    <Link href={roomPage} className="inline-block rounded-2xl bg-primary px-6 py-3 font-bold text-white">Chọn lại ngày</Link>
                  </div>
                ) : bankError || !bank ? (
                  <BankMissing />
                ) : (
                  <div className="w-full">
                    <div className="bg-slate-50 p-6 rounded-2xl mb-6 border border-dashed border-slate-300 text-center">
                      <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">qr_code_scanner</span>
                      <p className="text-sm text-slate-500">Bấm nút dưới để tạo đơn và nhận mã VietQR riêng cho đơn của bạn.</p>
                    </div>
                    <button
                      onClick={handleConfirm}
                      disabled={submitting || !quote}
                      className="w-full bg-primary hover:bg-primary/90 text-white font-black py-4 px-6 rounded-2xl transition-all shadow-xl shadow-primary/20 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {submitting ? 'Đang tạo đơn...' : 'Đặt phòng và lấy mã QR'} <span className="material-symbols-outlined">qr_code</span>
                    </button>
                  </div>
                )
              ) : paid ? (
                <div className="py-6 text-center">
                  <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="material-symbols-outlined text-4xl">check_circle</span>
                  </div>
                  <h4 className="font-bold text-xl text-slate-900">Đã nhận thanh toán!</h4>
                  <p className="text-sm text-slate-500 mt-2">Đơn đặt phòng của bạn đã được xác nhận.</p>
                  <div className="mt-8 flex flex-col gap-3">
                    <button
                      onClick={() => setShowInvoice(true)}
                      className="w-full flex items-center justify-center gap-2 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg"
                    >
                      <span className="material-symbols-outlined">description</span> Xem biên nhận thanh toán
                    </button>
                    <Link
                      href={`/my-bookings/${booking.id}`}
                      className="w-full py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                    >
                      Xem chi tiết đơn
                    </Link>
                  </div>
                </div>
              ) : status === 'cancelled' ? (
                <div className="py-6 text-center space-y-4">
                  <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
                    <span className="material-symbols-outlined text-4xl">event_busy</span>
                  </div>
                  <h4 className="font-bold text-xl text-slate-900">Đơn #{booking.id} đã bị huỷ</h4>
                  <p className="text-sm text-slate-500">
                    Đơn chưa được thanh toán trong thời gian giữ phòng hoặc đã được huỷ. Bạn không cần chuyển khoản cho đơn này.
                    Nếu phòng còn trống, bạn có thể đặt lại.
                  </p>
                  <Link href={roomPage} className="inline-block rounded-2xl bg-primary px-6 py-3 font-bold text-white hover:bg-primary/90">
                    Xem phòng và đặt lại
                  </Link>
                </div>
              ) : expired ? (
                <div className="py-6 text-center space-y-4">
                  <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                    <span className="material-symbols-outlined text-4xl">timer_off</span>
                  </div>
                  <h4 className="font-bold text-xl text-slate-900">Hết thời gian giữ phòng</h4>
                  <p className="text-sm text-slate-500">
                    Đơn #{booking.id} chưa nhận được tiền nên phòng không còn được giữ. Đừng chuyển khoản cho đơn này nữa; bạn hãy chọn lại ngày để đặt đơn mới.
                  </p>
                  <Link href={roomPage} className="inline-block rounded-2xl bg-primary px-6 py-3 font-bold text-white hover:bg-primary/90">
                    Chọn lại ngày
                  </Link>
                </div>
              ) : bankError || !bank ? (
                <BankMissing />
              ) : (
                <div className="flex flex-col items-center text-center">
                  {remaining !== null && (
                    <p className={`mb-4 w-full rounded-2xl px-4 py-3 text-sm font-bold ${remaining < 5 * 60_000 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`} role="timer">
                      Giữ phòng cho bạn trong <span className="font-black tabular-nums">{formatCountdown(remaining)}</span>
                    </p>
                  )}
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
                    <span className="material-symbols-outlined">qr_code_2</span> Chuyển khoản qua VietQR
                  </h3>
                  <div className="mb-4 bg-white p-4 rounded-3xl shadow-lg border-4 border-primary/20">
                    <QrImage key={qrUrl} url={qrUrl} />
                  </div>
                  <h4 className="font-bold text-slate-900">Quét mã bằng ứng dụng ngân hàng</h4>
                  <div className="bg-slate-100 p-4 rounded-2xl w-full mt-4 space-y-2 text-left">
                    <BankLine label="Ngân hàng" value={bank.bankId} />
                    <BankLine label="Số tài khoản" value={bank.accountNumber} copy />
                    {bank.accountName && <BankLine label="Chủ tài khoản" value={bank.accountName} />}
                    <BankLine label="Số tiền" value={formatVnd(amountDue)} highlight />
                    <div className="pt-2 border-t border-slate-200">
                      <BankLine label="Nội dung" value={transferContent} copy mark />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-4 flex items-center gap-1 justify-center">
                    <span className="material-symbols-outlined text-xs animate-spin">sync</span>
                    Đang chờ giao dịch… Giữ nguyên nội dung chuyển khoản để đơn được xác nhận tự động.
                  </p>
                  <Link href={`/my-bookings/${booking.id}`} className="mt-4 text-sm font-bold text-primary hover:underline">
                    Xem chi tiết đơn
                  </Link>
                </div>
              )}

              <p className="text-[11px] text-slate-400 text-center leading-relaxed mt-6">
                Khi đặt phòng, bạn đồng ý với <Link href="/dieu-khoan" className="underline">điều khoản sử dụng</Link> và{' '}
                <Link href="/chinh-sach-huy" className="underline">chính sách huỷ phòng</Link> của StayMaster.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Biên nhận thanh toán (hoá đơn PDF đầy đủ có trong "Đơn đặt phòng của tôi" sau chuyến đi) */}
      {showInvoice && booking && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8 bg-black/60 backdrop-blur-md print:bg-white print:p-0">
          <div className="bg-white w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-full print:shadow-none print:max-h-none print:w-full">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center gap-2 print:hidden">
              <h3 className="font-black text-slate-900">Biên nhận thanh toán</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="h-10 px-4 bg-primary text-white rounded-xl font-bold text-sm flex items-center gap-2 shadow-lg shadow-primary/20"
                >
                  <span className="material-symbols-outlined text-lg">print</span> In / Lưu PDF
                </button>
                <button
                  onClick={() => setShowInvoice(false)}
                  className="h-10 w-10 bg-slate-100 text-slate-500 rounded-xl flex items-center justify-center hover:bg-slate-200 transition-all font-bold"
                  aria-label="Đóng"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-10 print:p-0 print:overflow-visible bg-white text-slate-900">
              <div className="print-content space-y-8">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <div className="text-2xl font-black text-primary tracking-tighter mb-1">STAYMASTER</div>
                    <p className="text-xs text-slate-400 font-bold">Biên nhận thanh toán</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black text-green-600 border-2 border-green-600 px-3 py-1 rounded-lg inline-block">Đã thanh toán</div>
                    <p className="text-xs text-slate-400 mt-2 font-bold">Đơn #{booking.id}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-8 border-t border-slate-100">
                  <div className="space-y-4">
                    <section>
                      <h4 className="text-xs font-black text-slate-400 mb-1">Khách hàng</h4>
                      <p className="text-sm font-bold">{booking.userName || user.fullName}</p>
                      <p className="text-xs text-slate-500">{booking.userEmail || user.email}</p>
                    </section>
                    <section>
                      <h4 className="text-xs font-black text-slate-400 mb-1">Cơ sở lưu trú</h4>
                      <p className="text-sm font-bold text-primary">{propertyName}</p>
                      <p className="text-xs text-slate-500">{address}</p>
                    </section>
                  </div>
                  <div className="space-y-4 bg-slate-50 p-6 rounded-2xl">
                    <div>
                      <h4 className="text-xs font-black text-slate-400 mb-1">Ngày lưu trú</h4>
                      <p className="text-sm font-bold">{formatDate(checkIn)} – {formatDate(checkOut)}</p>
                      <p className="text-xs font-bold text-primary">{nights} đêm · {guests} khách</p>
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-400 mb-1">Phòng</h4>
                      <p className="text-sm font-bold">{name}</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-black text-slate-400 mb-4">Chi tiết thanh toán</h4>
                  <BookingPriceRows booking={booking} />
                  <div className="mt-4 flex justify-between items-center border-t-2 border-slate-900 pt-4">
                    <span className="text-lg font-black">Đã thanh toán</span>
                    <span className="text-2xl font-black text-primary">{formatVnd(amountDue)}</span>
                  </div>
                </div>

                <p className="pt-8 border-t border-dashed border-slate-200 text-xs text-slate-400 text-center font-bold">
                  Hoá đơn PDF đầy đủ có trong &quot;Đơn đặt phòng của tôi&quot; sau khi kết thúc chuyến đi.
                </p>
              </div>
            </div>
          </div>
          <style jsx global>{`
            @media print {
              body * { visibility: hidden; }
              .print-content, .print-content * { visibility: visible; }
              .print-content { position: absolute; left: 0; top: 0; width: 100%; padding: 2cm; }
            }
          `}</style>
        </div>
      )}
    </main>
  );
}

function Detail({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-slate-500 text-xs font-bold mb-1">{label}</p>
      <p className="text-slate-900 text-sm font-bold">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

/**
 * Ảnh VietQR: trong lúc tải hiện "Đang tải mã QR…"; chỉ khi ảnh lỗi (mạng chặn qr.sepay.vn...) mới báo
 * không tải được và hướng dẫn chuyển khoản tay theo thông tin bên dưới. Đổi url thì dùng key để làm mới.
 */
function QrImage({ url }: { url: string }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <div className="relative w-48 h-48 flex items-center justify-center rounded-xl bg-slate-50 px-3 text-center text-xs font-semibold text-slate-500">
      {state === "loading" && (
        <span className="flex flex-col items-center gap-2">
          <span className="material-symbols-outlined animate-spin text-slate-400">progress_activity</span>
          Đang tải mã QR…
        </span>
      )}
      {state === "failed" && "Không tải được mã QR. Bạn chuyển khoản theo số tài khoản và nội dung bên dưới nhé."}
      {state !== "failed" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt="Mã VietQR"
          className={`absolute inset-0 w-48 h-48 rounded-xl bg-white transition-opacity ${state === "ready" ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setState("ready")}
          onError={() => setState("failed")}
        />
      )}
    </div>
  );
}

function BankMissing() {
  return (
    <div className="p-4 bg-amber-50 text-amber-800 rounded-2xl text-sm">
      Hệ thống chưa cấu hình tài khoản nhận tiền nên chưa thể thanh toán. Vui lòng thử lại sau hoặc liên hệ StayMaster.
    </div>
  );
}

function BankLine({ label, value, copy, highlight, mark }: { label: string; value: string; copy?: boolean; highlight?: boolean; mark?: boolean }) {
  const doCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Đã sao chép ${label.toLowerCase()}`);
    } catch {
      toast.error('Không sao chép được');
    }
  };
  return (
    <div className="flex justify-between items-center gap-3">
      <span className="text-xs text-slate-500 font-bold">{label}</span>
      <span className="flex items-center gap-1 min-w-0">
        <span className={`font-black truncate ${highlight ? 'text-sm text-primary' : 'text-xs text-slate-900'} ${mark ? 'bg-yellow-100 px-2 py-0.5 rounded' : ''}`}>
          {value}
        </span>
        {copy && (
          <button type="button" onClick={doCopy} aria-label={`Sao chép ${label.toLowerCase()}`} className="text-slate-400 hover:text-primary">
            <span className="material-symbols-outlined text-base">content_copy</span>
          </button>
        )}
      </span>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <PaymentContent />
    </Suspense>
  );
}
