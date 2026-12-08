"use client";

import React, { use, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import type { BookedRange, PriceQuote, Room, RoomReviews } from '@/types/api';
import { RoomService } from '@/services/room.service';
import { BookingService } from '@/services/booking.service';
import { ReviewService } from '@/services/review.service';
import { InboxService } from '@/services/inbox.service';
import { getImageUrl } from '@/lib/image-utils';
import { amenityDisplay } from '@/lib/amenities';
import { formatDate, formatVnd, isoDay, nightsBetween } from '@/lib/format';
import { openConversation } from '@/lib/chat-events';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/hooks/useAuth';
import { DateRangeCalendar } from '@/components/booking/DateRangeCalendar';
import { FavoriteButton } from '@/components/rooms/FavoriteButton';
import { RoomReviewsSection } from '@/components/reviews/RoomReviewsSection';
import { LocationCard } from '@/components/customer/LocationCard';
import { QuoteRows } from '@/components/customer/PriceRows';
import { useMediaQuery } from '@/components/customer/useMediaQuery';
import { SectionNav } from '@/components/customer/SectionNav';

const SECTIONS = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'amenities', label: 'Tiện nghi' },
  { id: 'reviews', label: 'Đánh giá' },
  { id: 'location', label: 'Vị trí' },
  { id: 'ask', label: 'Hỏi chủ nhà' },
] as const;

const REVIEW_PAGE_SIZE = 5;
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1470&q=80';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

type Query = Record<string, string | string[] | undefined>;
const firstValue = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Ngày nhận / trả phòng lấy từ link (ví dụ từ trang tìm phòng); bỏ qua nếu sai hoặc đã qua */
function initialDates(query: Query) {
  const checkIn = firstValue(query.checkIn);
  const checkOut = firstValue(query.checkOut);
  if (!DAY_RE.test(checkIn) || !DAY_RE.test(checkOut) || checkIn < isoDay(0) || checkOut <= checkIn) {
    return { checkIn: '', checkOut: '' };
  }
  return { checkIn, checkOut };
}

/** Đêm nào trong [checkIn, checkOut) đã kín: "blocked" nếu chủ nhà chặn ngày, "booked" nếu đã có đơn, null nếu còn trống */
function overlapsBooked(checkIn: string, checkOut: string, ranges: BookedRange[]): BookedRange['kind'] | null {
  if (!checkIn || !checkOut) return null;
  const hits = ranges.filter(r => checkIn < r.to.slice(0, 10) && checkOut > r.from.slice(0, 10));
  if (hits.length === 0) return null;
  return hits.some(r => r.kind === 'blocked') ? 'blocked' : 'booked';
}

const CONFLICT_MESSAGE: Record<BookedRange['kind'], string> = {
  blocked: 'Chủ nhà tạm ngưng nhận khách trong khoảng ngày này, vui lòng chọn ngày khác',
  booked: 'Phòng đã kín trong khoảng ngày này, vui lòng chọn ngày khác',
};

export default function RoomDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}) {
  const { id } = use(params);
  const query = use(searchParams);
  const roomId = Number(id);
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const wide = useMediaQuery('(min-width: 640px)');

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [ranges, setRanges] = useState<BookedRange[]>([]);
  const [reviews, setReviews] = useState<RoomReviews | null>(null);
  const [dates, setDates] = useState(() => initialDates(query));
  const [guests, setGuests] = useState(() => Math.max(1, Math.floor(Number(firstValue(query.guests))) || 1));
  const [pickerOpen, setPickerOpen] = useState(false);
  const bookingForm = useRef<HTMLFormElement>(null);
  const [quoteState, setQuoteState] = useState<{ key: string; quote?: PriceQuote; error?: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let alive = true;
    RoomService.getRoomById(roomId)
      .then(r => {
        if (!alive) return;
        setRoom(r);
        // Số khách từ link không vượt sức chứa của phòng
        setGuests(g => Math.min(g, Math.max(1, r.capacity)));
      })
      .catch(err => console.error('Failed to fetch room:', err))
      .finally(() => alive && setLoading(false));
    BookingService.bookedRanges(roomId)
      .then(r => alive && setRanges(r))
      .catch(() => {});
    ReviewService.getRoomReviews(roomId, 1, REVIEW_PAGE_SIZE)
      .then(r => alive && setReviews(r))
      .catch(() =>
        alive && setReviews({ roomId, count: 0, distribution: [0, 0, 0, 0, 0], propertyCount: 0, page: 1, pageSize: REVIEW_PAGE_SIZE, items: [] }),
      );
    return () => {
      alive = false;
    };
  }, [roomId]);

  // Báo giá khi đã chọn đủ hai ngày (giá cuối tuần, phí dịch vụ, thuế do backend tính)
  const dateKey = dates.checkIn && dates.checkOut ? `${dates.checkIn}|${dates.checkOut}` : '';
  useEffect(() => {
    if (!dateKey) return;
    let alive = true;
    const [checkIn, checkOut] = dateKey.split('|');
    BookingService.quote(roomId, checkIn, checkOut)
      .then(quote => alive && setQuoteState({ key: dateKey, quote }))
      .catch(err => alive && setQuoteState({ key: dateKey, error: err instanceof ApiError ? err.message : 'Không tính được giá cho khoảng ngày này' }));
    return () => {
      alive = false;
    };
  }, [roomId, dateKey]);

  const currentQuote = dateKey && quoteState?.key === dateKey ? quoteState : null;
  const quote = currentQuote?.quote;
  const quoteLoading = !!dateKey && !currentQuote;
  const conflict = useMemo(() => overlapsBooked(dates.checkIn, dates.checkOut, ranges), [dates, ranges]);

  /** Trang hiện tại kèm ngày đã chọn, để quay lại sau khi đăng nhập */
  const currentPath = () => {
    const q = new URLSearchParams();
    if (dates.checkIn && dates.checkOut) {
      q.set('checkIn', dates.checkIn);
      q.set('checkOut', dates.checkOut);
    }
    if (guests > 1) q.set('guests', String(guests));
    const s = q.toString();
    return s ? `${pathname}?${s}` : pathname;
  };
  const loginUrl = () => `/login?next=${encodeURIComponent(currentPath())}`;

  const askHost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push(loginUrl());
      return;
    }
    if (!question.trim()) return;
    setAsking(true);
    try {
      const res = await InboxService.ask(roomId, question.trim());
      toast.success(res.message);
      setQuestion('');
      openConversation(res.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không gửi được câu hỏi');
    } finally {
      setAsking(false);
    }
  };

  const share = async () => {
    if (!room) return;
    const url = `${window.location.origin}/rooms/${room.id}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: room.name, text: `${room.name} — ${room.propertyName ?? 'StayMaster'}`, url });
        return;
      } catch (err) {
        // Người dùng đóng bảng chia sẻ: không làm gì thêm
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Đã sao chép đường dẫn phòng');
    } catch {
      toast.error('Không sao chép được, bạn hãy copy đường dẫn trên thanh địa chỉ');
    }
  };

  const changeDates = (checkIn: string, checkOut: string) => {
    setDates({ checkIn, checkOut });
    if (checkIn && checkOut) setPickerOpen(false);
  };

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    const { checkIn, checkOut } = dates;
    if (!checkIn || !checkOut) {
      toast.error('Bạn chọn ngày nhận và trả phòng trước nhé');
      setPickerOpen(true);
      return;
    }
    if (conflict) {
      toast.error(CONFLICT_MESSAGE[conflict]);
      setPickerOpen(true);
      return;
    }
    if (!user) {
      toast('Đăng nhập để đặt phòng');
      router.push(loginUrl());
      return;
    }

    // Kiểm tra lại phòng còn trống trước khi sang trang thanh toán
    setChecking(true);
    try {
      const { unavailableRoomIds } = await RoomService.getAvailability(checkIn, checkOut);
      if (unavailableRoomIds.includes(room.id)) {
        toast.error('Phòng không còn trống trong khoảng ngày này, vui lòng chọn ngày khác');
        return;
      }
    } catch {
      // Không kiểm tra được thì vẫn cho đi tiếp; backend sẽ kiểm tra lại khi tạo đơn
    } finally {
      setChecking(false);
    }
    router.push(`/booking/payment?roomId=${room.id}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full"></div></div>;
  if (!room) return <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 font-bold"><span className="material-symbols-outlined text-6xl mb-4">error</span>Không tìm thấy phòng.</div>;

  const ownCount = reviews?.count ?? 0;
  const ownAverage = ownCount > 0 && reviews?.average != null ? reviews.average : null;
  const ratingBadge = ownAverage != null ? (
    <a href="#reviews" className="flex items-center gap-1 hover:text-slate-900">
      <span className="material-symbols-outlined text-base text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
      {ownAverage.toFixed(1)} · <span className="underline underline-offset-4">{ownCount} đánh giá</span>
    </a>
  ) : room.rating ? (
    <span className="flex items-center gap-1" title="Điểm trung bình của cả cơ sở">
      <span className="material-symbols-outlined text-base text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
      {room.rating.toFixed(1)} <span className="font-medium">điểm của cơ sở</span>
    </span>
  ) : (
    <span className="flex items-center gap-1">
      <span className="material-symbols-outlined text-base text-slate-300">star</span> Chưa có đánh giá
    </span>
  );

  const nights = nightsBetween(dates.checkIn, dates.checkOut);
  const address = room.fullAddress || room.propertyLocation;
  const thumbs = (room.imageUrls || []).filter(u => u !== room.mainImageUrl);

  return (
    <main className="max-w-7xl mx-auto px-4 pt-8 pb-28 lg:pb-20 bg-white">
        <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mb-2 leading-tight">{room.name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-slate-500">
                {ratingBadge}
                {room.propertyName && <span>{room.propertyName}</span>}
                {address && (
                  <a href="#location" className="flex items-center gap-1 underline underline-offset-4 decoration-2 decoration-primary/30 hover:text-slate-900">
                    <span className="material-symbols-outlined text-base">location_on</span>{address}
                  </a>
                )}
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
             <button type="button" onClick={share} className="p-3 rounded-2xl bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-2 font-bold text-sm">
                <span className="material-symbols-outlined text-lg">share</span> Chia sẻ
             </button>
             <FavoriteButton roomId={room.id} variant="button" />
          </div>
        </div>

        {/* Điện thoại: vuốt ngang xem mọi ảnh */}
        <div className="md:hidden -mx-4 px-4 mb-10 flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar">
          {[room.mainImageUrl, ...thumbs].filter(Boolean).map((u, i, all) => (
            <div key={`${u}-${i}`} className="relative snap-center shrink-0 w-[85%] h-[240px] rounded-3xl overflow-hidden bg-slate-200">
              <img src={getImageUrl(u) || FALLBACK_IMAGE} alt={`${room.name} — ảnh ${i + 1}`} className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMAGE; }} />
              <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-black/50 text-white text-[11px] font-bold">{i + 1}/{all.length}</span>
            </div>
          ))}
        </div>

        {/* Gallery Grid */}
        <div className="hidden md:grid md:grid-cols-4 md:grid-rows-2 md:h-[500px] gap-3 rounded-3xl overflow-hidden mb-12 shadow-2xl shadow-indigo-500/10">
           <div className="md:col-span-2 md:row-span-2 overflow-hidden group">
              <img
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 bg-slate-200"
                src={getImageUrl(room.mainImageUrl) || FALLBACK_IMAGE}
                alt={room.name}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = FALLBACK_IMAGE;
                }}
              />
           </div>
           {Array.from({ length: 4 }).map((_, i) => {
             // Chỉ ảnh thật của phòng (bỏ ảnh chính đã hiện ở ô lớn); thiếu ảnh thì để ô trống
             const url = getImageUrl(thumbs[i]);
             return (
              <div key={i} className="hidden md:block overflow-hidden group bg-slate-100">
                {url ? (
                  <img
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    src={url}
                    alt={`Ảnh phòng ${i + 2}`}
                    onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <span className="material-symbols-outlined text-4xl">image</span>
                  </div>
                )}
              </div>
             );
           })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
           <div className="lg:col-span-2 min-w-0">
              <SectionNav items={SECTIONS} />
              <section id="overview" className="scroll-mt-32">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 py-8 border-b border-slate-100 mb-8">
                 <Feature icon="groups" text={`Tối đa ${room.capacity} khách`} />
                 <Feature icon="king_bed" text={`${room.bedCount || 1} giường`} />
                 {room.area ? <Feature icon="square_foot" text={`${room.area} m²`} /> : null}
                 <Feature icon="meeting_room" text={room.roomType || 'Phòng tiêu chuẩn'} />
                 <Feature icon="login" text={`Nhận phòng từ ${room.checkInTime || '14:00'}`} />
                 <Feature icon="logout" text={`Trả phòng trước ${room.checkOutTime || '12:00'}`} />
              </div>

              <div className="prose max-w-none mb-12">
                 <h2 className="text-2xl font-black text-slate-900 mb-4">Thông tin chi tiết</h2>
                 <p className="text-slate-600 font-medium leading-relaxed mb-6 whitespace-pre-line">
                    {room.description || "Không có mô tả chi tiết cho không gian này."}
                 </p>

                 {room.propertyDescription && (
                    <div className="mt-8 p-6 bg-slate-50 rounded-3xl border border-slate-100">
                      <h3 className="text-xl font-black text-slate-900 mb-3">Về chỗ nghỉ</h3>
                      <p className="text-slate-500 font-medium italic">&ldquo;{room.propertyDescription}&rdquo;</p>
                    </div>
                 )}
              </div>
              </section>

              <section id="amenities" className="mb-12 border-t border-slate-100 pt-10 scroll-mt-32">
                <h2 className="text-2xl font-black text-slate-900 mb-6">Tiện nghi chính</h2>
                {room.amenities && room.amenities.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-6 gap-x-4">
                    {room.amenities.map(a => {
                      const { icon, label } = amenityDisplay(a);
                      return (
                        <div key={a.id} className="flex items-center gap-3 text-slate-700 font-bold">
                          <span className="material-symbols-outlined text-primary">{icon}</span> {label}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-slate-400 font-medium">Chủ nhà chưa cập nhật tiện nghi cho phòng này.</p>
                )}
              </section>

              <RoomReviewsSection
                key={roomId}
                roomId={roomId}
                initial={reviews}
                pageSize={REVIEW_PAGE_SIZE}
                className="mb-12 border-t border-slate-100 pt-10"
              />

              <section id="location" className="mb-12 border-t border-slate-100 pt-10 scroll-mt-32">
                <h2 className="text-2xl font-black text-slate-900 mb-6">Vị trí</h2>
                <LocationCard lat={room.latitude} lng={room.longitude} address={address} title={room.propertyName || room.name} />
              </section>

              <section id="ask" className="mb-12 border-t border-slate-100 pt-10 scroll-mt-32">
                <h2 className="text-2xl font-black text-slate-900 mb-2">Hỏi chủ nhà</h2>
                <p className="text-slate-500 font-medium mb-4">Chủ nhà trả lời ngay trong khung chat ở góc dưới màn hình, bạn nhận thông báo khi có trả lời. Bạn cũng có thể hỏi trợ lý AI trước.</p>
                <form onSubmit={askHost} className="space-y-3">
                  <textarea
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    maxLength={2000}
                    rows={3}
                    placeholder={user ? "Ví dụ: Tôi có thể nhận phòng sớm lúc 10 giờ không?" : "Đăng nhập để gửi câu hỏi cho chủ nhà"}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                  <button
                    type="submit"
                    disabled={asking || (!!user && !question.trim())}
                    className="px-6 py-3 rounded-2xl bg-slate-900 text-white text-sm font-bold disabled:opacity-40"
                  >
                    {!user ? 'Đăng nhập để hỏi' : asking ? 'Đang gửi...' : 'Gửi câu hỏi'}
                  </button>
                </form>
              </section>
           </div>

           {/* Booking Sidebar */}
           <div className="relative">
              <div id="booking" className="sticky top-32 scroll-mt-24 p-5 sm:p-8 rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-indigo-500/10">
                 <div className="flex flex-wrap justify-between items-start gap-2 mb-6">
                    <div>
                       <span className="text-2xl font-black text-slate-900">{formatVnd(room.basePrice)}</span>
                       <span className="text-slate-500 font-bold">/đêm</span>
                       {room.weekendPrice ? (
                         <p className="mt-1 text-xs font-bold text-slate-500">Giá cuối tuần (T6, T7): {formatVnd(room.weekendPrice)}/đêm</p>
                       ) : null}
                    </div>
                    <div className="text-xs font-bold text-slate-500">{ratingBadge}</div>
                 </div>

                 <form ref={bookingForm} onSubmit={handleBooking} className="space-y-4">
                    <div className="relative">
                      <div className="border border-slate-200 rounded-2xl divide-y divide-slate-200">
                         <button
                           type="button"
                           onClick={() => setPickerOpen(o => !o)}
                           aria-expanded={pickerOpen}
                           className="grid w-full grid-cols-2 divide-x divide-slate-200 text-left rounded-t-2xl hover:bg-slate-50"
                         >
                            <span className="p-3">
                               <span className="block text-[11px] font-bold text-slate-500 mb-1">Nhận phòng</span>
                               <span className={`block text-sm font-bold ${dates.checkIn ? 'text-slate-900' : 'text-slate-400'}`}>
                                 {dates.checkIn ? formatDate(dates.checkIn) : 'Chọn ngày'}
                               </span>
                            </span>
                            <span className="p-3">
                               <span className="block text-[11px] font-bold text-slate-500 mb-1">Trả phòng</span>
                               <span className={`block text-sm font-bold ${dates.checkOut ? 'text-slate-900' : 'text-slate-400'}`}>
                                 {dates.checkOut ? formatDate(dates.checkOut) : 'Chọn ngày'}
                               </span>
                            </span>
                         </button>
                         <div className="p-3">
                            <label htmlFor="guests" className="block text-[11px] font-bold text-slate-500 mb-1">Số khách</label>
                            <select id="guests" className="block w-full bg-transparent text-sm font-bold focus:outline-none" value={guests} onChange={e => setGuests(parseInt(e.target.value))}>
                               {Array.from({ length: Math.max(1, room.capacity) }).map((_, i) => <option key={i} value={i + 1}>{i + 1} khách</option>)}
                            </select>
                         </div>
                      </div>

                      {pickerOpen && (
                        <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 lg:absolute lg:right-0 lg:top-full lg:z-30 lg:mt-2 lg:w-[620px] lg:shadow-2xl">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <p className="text-sm font-black text-slate-900">
                              {nights > 0 ? `${nights} đêm · ${formatDate(dates.checkIn)} – ${formatDate(dates.checkOut)}` : 'Chọn ngày'}
                            </p>
                            <button type="button" onClick={() => setPickerOpen(false)} className="rounded-xl px-3 py-1.5 text-sm font-bold text-primary hover:bg-primary/5">
                              Xong
                            </button>
                          </div>
                          <DateRangeCalendar
                            checkIn={dates.checkIn}
                            checkOut={dates.checkOut}
                            ranges={ranges}
                            onChange={changeDates}
                            months={wide ? 2 : 1}
                          />
                        </div>
                      )}
                    </div>

                    {conflict && (
                      <p className="rounded-2xl bg-red-50 p-3 text-xs font-bold text-red-600">
                        {CONFLICT_MESSAGE[conflict]}.
                      </p>
                    )}

                    <button type="submit" disabled={checking} className="w-full py-4 bg-gradient-to-r from-primary to-blue-600 text-white rounded-2xl font-black text-base hover:opacity-90 transition-opacity shadow-lg shadow-primary/25 disabled:opacity-50">
                       {checking ? 'Đang kiểm tra...' : 'Đặt phòng ngay'}
                    </button>
                 </form>

                 <p className="text-center text-slate-400 text-xs font-bold mt-4">Bạn chưa bị trừ tiền ngay lúc này</p>

                 {dateKey && (
                    <div className="mt-6 pt-6 border-t border-slate-100">
                       {quoteLoading ? (
                         <div className="space-y-3">
                           {[0, 1, 2].map(i => <div key={i} className="h-4 animate-pulse rounded bg-slate-100" />)}
                         </div>
                       ) : quote ? (
                         <>
                           <QuoteRows quote={quote} />
                           <p className="mt-4 text-xs font-medium text-slate-500">
                             Sau khi đặt, phòng được giữ cho bạn {quote.paymentHoldMinutes} phút để chuyển khoản.
                           </p>
                         </>
                       ) : (
                         <p className="text-sm font-bold text-red-600">{currentQuote?.error}</p>
                       )}
                    </div>
                 )}
              </div>
           </div>
        </div>

        {/* Điện thoại: thanh đặt phòng luôn ở đáy màn hình, không phải cuộn xuống cuối trang */}
        <div className="has-bottom-bar lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {quote ? (
                <>
                  <p className="text-base font-black text-slate-900">{formatVnd(quote.total)}</p>
                  <p className="truncate text-xs font-bold text-slate-500">
                    {quote.nights} đêm · {formatDate(dates.checkIn)} – {formatDate(dates.checkOut)}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-base font-black text-slate-900">
                    {formatVnd(room.basePrice)}<span className="text-xs font-bold text-slate-500">/đêm</span>
                  </p>
                  <p className="text-xs font-bold text-slate-500">Chọn ngày để xem tổng giá</p>
                </>
              )}
            </div>
            <button
              type="button"
              disabled={checking}
              onClick={() => {
                if (quote) {
                  bookingForm.current?.requestSubmit();
                  return;
                }
                setPickerOpen(true);
                document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="shrink-0 rounded-2xl bg-primary px-6 py-3 text-sm font-black text-white shadow-lg shadow-primary/25 disabled:opacity-50"
            >
              {quote ? (checking ? 'Đang kiểm tra...' : 'Đặt phòng') : 'Chọn ngày'}
            </button>
          </div>
        </div>
      </main>
  );
}

function Feature({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="material-symbols-outlined text-primary text-3xl">{icon}</span>
      <span className="text-sm font-black text-slate-900">{text}</span>
    </div>
  );
}
