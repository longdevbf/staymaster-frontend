"use client";
/* eslint-disable @next/next/no-img-element -- ảnh phòng lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { RoomService } from "@/services/room.service";
import { StatisticsService } from "@/services/statistics.service";
import type { Room, RoomRecommendationDto } from "@/types/api";
import { API_BASE_URL } from "@/lib/api-client";
import { getImageUrl } from "@/lib/image-utils";
import { formatDate, formatVnd, isoDay } from "@/lib/format";
import { normalizeText } from "@/lib/text";

const MAX_CITIES = 8;
const MAX_ROOMS = 8;
const MAX_REVIEWS = 6;
const MAX_GUESTS = 20;

/** Đánh giá nổi bật từ GET /reviews/featured */
interface FeaturedReview {
  id: number;
  roomId: number;
  roomName?: string;
  propertyName?: string;
  city?: string;
  userName?: string;
  userAvatar?: string | null;
  stars: number;
  comment: string;
  createdAt?: string;
}

interface Destination {
  name: string;
  count: number;
  minPrice: number | null;
  image: string | null;
}

function isFeaturedReview(value: unknown): value is FeaturedReview {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  return typeof r.roomId === "number" && typeof r.comment === "string" && r.comment.trim().length > 0;
}

/** Ngày kế tiếp của một ngày YYYY-MM-DD */
function nextDay(day: string): string {
  return isoDay(1, new Date(`${day}T00:00:00`));
}

/** Tên thành phố có dấu ("Hà Nội") được ưu tiên hiển thị hơn tên không dấu ("Ha Noi") */
function hasDiacritics(text: string): boolean {
  return text.normalize("NFD") !== text || /[đĐ]/.test(text);
}

// "Hôm nay" chỉ tính trên trình duyệt (giờ máy của khách), để HTML từ máy chủ không lệch ngày.
const noopSubscribe = () => () => {};

export default function HomePage() {
  const router = useRouter();
  const today = useSyncExternalStore(noopSubscribe, () => isoDay(0), () => "");

  const [query, setQuery] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [recommendations, setRecommendations] = useState<RoomRecommendationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reviews, setReviews] = useState<FeaturedReview[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      RoomService.getAllRooms(),
      StatisticsService.getRoomRecommendations().catch(() => [] as RoomRecommendationDto[]),
    ])
      .then(([roomData, recommendationData]) => {
        if (cancelled) return;
        setRooms(Array.isArray(roomData) ? roomData : []);
        setRecommendations(Array.isArray(recommendationData) ? recommendationData : []);
      })
      .catch(err => {
        console.error("Failed to load rooms", err);
        if (!cancelled) setLoadFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Đánh giá nổi bật: không cần đăng nhập; lỗi hoặc rỗng thì ẩn cả mục
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/reviews/featured?take=${MAX_REVIEWS}`, { signal: controller.signal })
      .then(res => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (Array.isArray(data)) setReviews(data.filter(isFeaturedReview).slice(0, MAX_REVIEWS));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // Điểm đến: gom phòng theo thành phố, nhiều phòng nhất lên trước
  const destinations = useMemo<Destination[]>(() => {
    const groups = new Map<string, Destination>();
    for (const room of rooms) {
      const city = room.propertyLocation?.trim();
      if (!city) continue;
      const key = normalizeText(city);
      const image = getImageUrl(room.mainImageUrl);
      const price = room.basePrice > 0 ? room.basePrice : null;
      const group = groups.get(key);
      if (!group) {
        groups.set(key, { name: city, count: 1, minPrice: price, image });
        continue;
      }
      group.count += 1;
      if (price !== null && (group.minPrice === null || price < group.minPrice)) group.minPrice = price;
      if (!group.image && image) group.image = image;
      if (!hasDiacritics(group.name) && hasDiacritics(city)) group.name = city;
    }
    return Array.from(groups.values())
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"))
      .slice(0, MAX_CITIES);
  }, [rooms]);

  // Phòng được yêu thích: theo thứ tự đề xuất của hệ thống; thiếu thì bù bằng phòng điểm cao
  const featuredRooms = useMemo<{ room: Room; reason?: string }[]>(() => {
    const byId = new Map(rooms.map(r => [r.id, r]));
    const picked: { room: Room; reason?: string }[] = [];
    const seen = new Set<number>();
    for (const rec of recommendations) {
      const room = byId.get(rec.roomId);
      if (!room || seen.has(room.id)) continue;
      picked.push({ room, reason: rec.reason });
      seen.add(room.id);
      if (picked.length === MAX_ROOMS) return picked;
    }
    const rest = rooms
      .filter(r => !seen.has(r.id))
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, MAX_ROOMS - picked.length);
    return [...picked, ...rest.map(room => ({ room }))];
  }, [rooms, recommendations]);

  const changeCheckIn = (value: string) => {
    setCheckIn(value);
    if (value && (!checkOut || checkOut <= value)) setCheckOut(nextDay(value));
  };

  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const q = query.trim();
    if (q) params.set("q", q);
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    params.set("guests", String(guests));
    router.push(`/discovery?${params.toString()}`);
  };

  const checkOutMin = checkIn ? nextDay(checkIn) : today ? nextDay(today) : undefined;
  const showRoomSections = loading || rooms.length > 0;

  return (
    <div className="overflow-x-hidden bg-slate-50 pb-20">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary via-blue-600 to-indigo-700">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl sm:h-96 sm:w-96" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-sky-300/20 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-32 pt-12 sm:px-6 sm:pb-40 sm:pt-20 lg:px-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/25">
            <span className="material-symbols-outlined text-base">travel_explore</span>
            Nhà nghỉ, khách sạn, homestay khắp Việt Nam
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Tìm chỗ nghỉ ưng ý, đặt phòng trong vài phút
          </h1>
          <p className="mt-4 max-w-2xl text-base font-medium leading-relaxed text-white/85 sm:text-lg">
            Giá hiện đủ trước khi đặt. Chuyển khoản VietQR, đơn tự xác nhận khi nhận đúng số tiền.
          </p>
        </div>
      </section>

      {/* Ô tìm kiếm */}
      <section className="relative z-10 mx-auto -mt-24 max-w-6xl px-4 sm:-mt-28 sm:px-6">
        <form
          onSubmit={search}
          className="grid grid-cols-1 gap-2 rounded-3xl border border-slate-100 bg-white p-3 shadow-2xl shadow-slate-900/10 sm:grid-cols-2 sm:gap-3 sm:p-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto]"
        >
          <SearchField icon="location_on" label="Điểm đến / tên chỗ ở" className="sm:col-span-2 xl:col-span-1">
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Đà Lạt, Hội An, tên khách sạn..."
              className="w-full border-0 bg-transparent p-0 text-sm font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:ring-0"
            />
          </SearchField>

          <SearchField icon="calendar_today" label="Ngày nhận phòng">
            <input
              type="date"
              value={checkIn}
              min={today || undefined}
              onChange={e => changeCheckIn(e.target.value)}
              className="block min-h-6 w-full appearance-none border-0 bg-transparent p-0 text-sm font-bold text-slate-900 focus:ring-0 [&::-webkit-date-and-time-value]:text-left"
            />
          </SearchField>

          <SearchField icon="event" label="Ngày trả phòng">
            <input
              type="date"
              value={checkOut}
              min={checkOutMin}
              onChange={e => setCheckOut(e.target.value)}
              className="block min-h-6 w-full appearance-none border-0 bg-transparent p-0 text-sm font-bold text-slate-900 focus:ring-0 [&::-webkit-date-and-time-value]:text-left"
            />
          </SearchField>

          <div role="group" aria-label="Số khách" className="flex items-center gap-3 rounded-2xl border border-transparent bg-slate-50 px-4 py-3">
            <span className="material-symbols-outlined text-primary">group</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">Số khách</span>
              <span className="text-sm font-bold text-slate-900">{guests} khách</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Bớt một khách"
                disabled={guests <= 1}
                onClick={() => setGuests(g => Math.max(1, g - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:text-slate-600"
              >
                <span className="material-symbols-outlined text-lg">remove</span>
              </button>
              <button
                type="button"
                aria-label="Thêm một khách"
                disabled={guests >= MAX_GUESTS}
                onClick={() => setGuests(g => Math.min(MAX_GUESTS, g + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-primary hover:text-primary disabled:opacity-40"
              >
                <span className="material-symbols-outlined text-lg">add</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-8 text-base font-black text-white shadow-xl shadow-primary/25 transition hover:bg-primary/90 active:scale-[0.98]"
          >
            <span className="material-symbols-outlined">search</span>
            Tìm phòng
          </button>
        </form>
      </section>

      {!loading && rooms.length === 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-12">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-12 text-center">
            <span className="material-symbols-outlined text-5xl text-slate-300">{loadFailed ? "cloud_off" : "hotel"}</span>
            <p className="text-lg font-black text-slate-900">
              {loadFailed ? "Chưa tải được danh sách phòng" : "Chưa có phòng nào đang mở bán"}
            </p>
            <p className="max-w-md text-sm font-medium text-slate-500">
              {loadFailed
                ? "Kết nối tới máy chủ đang chậm. Bạn tải lại trang sau ít phút, hoặc mở trang tìm phòng."
                : "Các chủ nhà đang chuẩn bị phòng. Bạn quay lại sau nhé."}
            </p>
            <Link href="/discovery" className="mt-2 rounded-2xl bg-primary px-6 py-3 text-sm font-black text-white hover:bg-primary/90">
              Mở trang tìm phòng
            </Link>
          </div>
        </section>
      )}

      {/* Điểm đến nổi bật */}
      {showRoomSections && (loading || destinations.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-12">
          <SectionHeading
            title="Điểm đến nổi bật"
            subtitle="Những nơi đang có nhiều phòng nhất trên StayMaster"
            action={{ href: "/discovery", label: "Xem tất cả phòng" }}
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-slate-200 sm:aspect-[4/3]" />
                ))
              : destinations.map(city => (
                  <Link
                    key={city.name}
                    href={`/discovery?city=${encodeURIComponent(city.name)}`}
                    className="group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-gradient-to-br from-slate-300 to-slate-400 shadow-sm transition hover:shadow-xl sm:aspect-[4/3]"
                  >
                    <span aria-hidden className="material-symbols-outlined absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 text-5xl text-white/60">
                      location_city
                    </span>
                    {city.image && (
                      <img
                        src={city.image}
                        alt={city.name}
                        loading="lazy"
                        onError={e => {
                          e.currentTarget.style.display = "none";
                        }}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                      <p className="text-base font-black leading-tight text-white sm:text-xl">{city.name}</p>
                      <p className="mt-1 text-xs font-bold text-white/85 sm:text-sm">
                        {city.count} phòng
                        {city.minPrice !== null && (
                          <>
                            <span className="hidden sm:inline"> · </span>
                            <span className="block sm:inline">từ {formatVnd(city.minPrice)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </Link>
                ))}
          </div>
        </section>
      )}

      {/* Phòng được yêu thích */}
      {showRoomSections && (loading || featuredRooms.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-12">
          <SectionHeading
            title="Phòng được yêu thích"
            subtitle="Giá là tiền phòng mỗi đêm. Phí dịch vụ 10% và thuế 5% được cộng và hiện đủ trước khi bạn đặt."
            action={{ href: "/discovery", label: "Tìm thêm phòng" }}
          />
          <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:scroll-px-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="w-[78%] shrink-0 snap-start animate-pulse sm:w-auto">
                    <div className="aspect-[4/3] rounded-3xl bg-slate-200" />
                    <div className="mt-4 h-5 w-3/4 rounded-lg bg-slate-200" />
                    <div className="mt-2 h-4 w-1/2 rounded-lg bg-slate-200" />
                  </div>
                ))
              : featuredRooms.map(({ room, reason }) => <RoomCard key={room.id} room={room} reason={reason} />)}
          </div>
        </section>
      )}

      {/* Đặt phòng thế nào */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-12">
        <SectionHeading title="Đặt phòng thế nào" subtitle="Từ lúc tìm phòng tới lúc nhận phòng, mọi bước đều làm trên StayMaster." />
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
          <Step
            n={1}
            icon="travel_explore"
            title="Tìm phòng"
            text="Chọn điểm đến và ngày ở. Bạn thấy đủ tiền phòng, phí dịch vụ 10% và thuế 5% trước khi xác nhận đặt."
          />
          <Step
            n={2}
            icon="qr_code_2"
            title="Chuyển khoản VietQR"
            text="Quét mã bằng ứng dụng ngân hàng. Khi nhận đúng số tiền, đơn tự chuyển sang “Đã xác nhận” và bạn nhận email xác nhận."
          />
          <Step
            n={3}
            icon="key"
            title="Nhận phòng"
            text="Đến nơi vào ngày nhận phòng. Sau khi trả phòng, bạn tải được hoá đơn PDF và viết đánh giá cho chỗ ở."
          />
        </ol>
        <div className="mt-4 grid gap-4 rounded-3xl bg-primary/5 p-5 ring-1 ring-primary/10 sm:grid-cols-2 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-6">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined mt-0.5 text-primary">smart_toy</span>
            <p className="text-sm font-medium leading-relaxed text-slate-600">
              <span className="font-black text-slate-900">Có câu hỏi?</span> Trợ lý AI ở góc màn hình trả lời ngay các câu hỏi chung. Câu nào trợ lý chưa chắc sẽ được chuyển cho chủ nhà hoặc StayMaster.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined mt-0.5 text-primary">chat</span>
            <p className="text-sm font-medium leading-relaxed text-slate-600">
              <span className="font-black text-slate-900">Muốn hỏi chủ nhà?</span> Nhắn trực tiếp từ trang phòng. Khi chủ nhà trả lời, bạn xem trong khung chat và nhận email báo.
            </p>
          </div>
          <Link href="/cau-hoi-thuong-gap" className="shrink-0 text-sm font-black text-primary hover:underline">
            Câu hỏi thường gặp
          </Link>
        </div>
      </section>

      {/* Khách nói gì */}
      {reviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-12">
          <SectionHeading title="Khách nói gì" subtitle="Đánh giá của khách đã ở, viết sau khi trả phòng." />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
            {reviews.map(review => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        </section>
      )}

      {/* Bạn là chủ nhà? */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-12">
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-6 sm:p-10">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/40 blur-3xl" />
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div>
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-sky-300">
                <span className="material-symbols-outlined text-base">storefront</span>
                Dành cho chủ nhà
              </p>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">Bạn là chủ nhà?</h2>
              <ul className="mt-5 grid gap-3 text-sm font-medium text-slate-300 sm:grid-cols-2">
                <HostPoint icon="add_home">Đăng phòng miễn phí. Phòng mới được StayMaster duyệt trước khi hiện cho khách.</HostPoint>
                <HostPoint icon="percent">StayMaster thu phí dịch vụ 10% từ khách, cộng vào hoá đơn của khách.</HostPoint>
                <HostPoint icon="account_balance_wallet">Tiền phòng được cộng vào số dư của bạn khi khách trả phòng.</HostPoint>
                <HostPoint icon="account_balance">Gửi yêu cầu rút tiền về tài khoản ngân hàng của bạn.</HostPoint>
              </ul>
            </div>
            <Link
              href="/login?mode=register-partner"
              className="flex items-center justify-center gap-2 rounded-2xl bg-white px-8 py-4 text-base font-black text-slate-900 transition hover:bg-slate-100 active:scale-[0.98]"
            >
              Đăng ký làm chủ nhà
              <span className="material-symbols-outlined">arrow_forward</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function SearchField({ icon, label, className = "", children }: { icon: string; label: string; className?: string; children: ReactNode }) {
  return (
    <label
      className={`flex cursor-text items-center gap-3 rounded-2xl border border-transparent bg-slate-50 px-4 py-3 transition-colors focus-within:border-primary focus-within:bg-white ${className}`}
    >
      <span className="material-symbols-outlined text-primary">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">{label}</span>
        {children}
      </span>
    </label>
  );
}

function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-2 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div>
        <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 max-w-2xl text-sm font-medium text-slate-500">{subtitle}</p>}
      </div>
      {action && (
        <Link href={action.href} className="flex shrink-0 items-center gap-1 text-sm font-black text-primary hover:underline">
          {action.label}
          <span className="material-symbols-outlined text-lg">arrow_forward</span>
        </Link>
      )}
    </div>
  );
}

function RoomCard({ room, reason }: { room: Room; reason?: string }) {
  const image = getImageUrl(room.mainImageUrl);
  const place = [room.propertyName, room.propertyLocation].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/rooms/${room.id}`}
      className="group flex w-[78%] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl sm:w-auto"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        <span aria-hidden className="material-symbols-outlined absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl text-slate-300">
          hotel
        </span>
        {image && (
          <img
            src={image}
            alt={room.name}
            loading="lazy"
            onError={e => {
              e.currentTarget.style.display = "none";
            }}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        )}
        <span className="absolute left-3 top-3 flex items-center gap-0.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-black text-slate-900 shadow-sm">
          <span className="material-symbols-outlined text-sm text-amber-500" style={{ fontVariationSettings: "'FILL' 1" }}>
            star
          </span>
          {room.rating ? room.rating.toFixed(1) : "Mới"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="line-clamp-1 font-black text-slate-900">{room.name}</p>
        {place && (
          <p className="flex items-center gap-1 text-xs font-bold text-slate-500">
            <span className="material-symbols-outlined text-sm">location_on</span>
            <span className="line-clamp-1">{place}</span>
          </p>
        )}
        {reason && <p className="line-clamp-1 text-[11px] font-bold text-emerald-600">{reason}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <p>
            <span className="text-lg font-black text-primary">{formatVnd(room.basePrice)}</span>
            <span className="text-xs font-bold text-slate-400">/đêm</span>
          </p>
          {room.capacity > 0 && (
            <span className="flex items-center gap-0.5 text-xs font-bold text-slate-500" title="Số khách tối đa">
              <span className="material-symbols-outlined text-sm">group</span>
              {room.capacity}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

function HostPoint({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="material-symbols-outlined shrink-0 text-xl text-sky-300">{icon}</span>
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

function Step({ n, icon, title, text }: { n: number; icon: string; title: string; text: string }) {
  return (
    <li className="flex gap-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <span className="material-symbols-outlined text-2xl">{icon}</span>
        <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-black text-white">
          {n}
        </span>
      </div>
      <div>
        <h3 className="font-black text-slate-900">{title}</h3>
        <p className="mt-1 text-sm font-medium leading-relaxed text-slate-500">{text}</p>
      </div>
    </li>
  );
}

function ReviewCard({ review }: { review: FeaturedReview }) {
  const avatar = getImageUrl(review.userAvatar);
  const name = review.userName?.trim() || "Khách StayMaster";
  const stars = Math.max(0, Math.min(5, Math.round(review.stars || 0)));
  const place = [review.roomName, review.city].filter(Boolean).join(" · ");
  return (
    <figure className="flex flex-col rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-0.5" aria-label={`${stars} trên 5 sao`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            aria-hidden
            className={`material-symbols-outlined text-lg ${i < stars ? "text-amber-500" : "text-slate-200"}`}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            star
          </span>
        ))}
      </div>
      <blockquote className="mt-3 flex-1 text-sm font-medium leading-relaxed text-slate-700">
        <p className="line-clamp-6">“{review.comment.trim()}”</p>
      </blockquote>
      <figcaption className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-black text-primary">
          {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-black text-slate-900">{name}</p>
          {place && (
            <Link href={`/rooms/${review.roomId}`} className="block truncate text-xs font-bold text-slate-500 hover:text-primary">
              {place}
            </Link>
          )}
        </div>
        {review.createdAt && <span className="shrink-0 text-xs font-bold text-slate-400">{formatDate(review.createdAt)}</span>}
      </figcaption>
    </figure>
  );
}
