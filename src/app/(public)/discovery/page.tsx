"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { RoomService } from "@/services/room.service";
import { StatisticsService } from "@/services/statistics.service";
import type { Amenity, Room, RoomRecommendationDto } from "@/types/api";
import { getImageUrl } from "@/lib/image-utils";
import { normalizeText } from "@/lib/text";
import { amenityDisplay } from "@/lib/amenities";
import { formatDate, formatVnd, isoDay } from "@/lib/format";
import { FavoriteButton } from "@/components/rooms/FavoriteButton";
import { MapView, type MapMarker } from "@/components/map/MapView";

const MAX_RECOMMENDATIONS = 8;
const PAGE_SIZE = 12;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

type Sort = "relevance" | "price_asc" | "price_desc" | "rating";
const SORTS: { value: Sort; label: string }[] = [
  { value: "relevance", label: "Phù hợp nhất" },
  { value: "price_asc", label: "Giá thấp → cao" },
  { value: "price_desc", label: "Giá cao → thấp" },
  { value: "rating", label: "Đánh giá cao" },
];
type View = "list" | "map";

interface Filters {
  q: string;
  checkIn: string;
  checkOut: string;
  /** 0 = bất kỳ */
  guests: number;
  /** "" = mọi tỉnh/thành */
  city: string;
  /** "" = mọi loại phòng */
  type: string;
  /** 0 = không giới hạn */
  minPrice: number;
  maxPrice: number;
  amenities: number[];
  sort: Sort;
}

const EMPTY_FILTERS: Filters = {
  q: "",
  checkIn: "",
  checkOut: "",
  guests: 0,
  city: "",
  type: "",
  minPrice: 0,
  maxPrice: 0,
  amenities: [],
  sort: "relevance",
};

const toInt = (v: string | null) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

function parseFilters(sp: URLSearchParams): Filters {
  const day = (k: string) => {
    const v = sp.get(k) ?? "";
    return DAY_RE.test(v) ? v : "";
  };
  const sort = sp.get("sort") as Sort | null;
  return {
    q: sp.get("q") ?? "",
    checkIn: day("checkIn"),
    checkOut: day("checkOut"),
    guests: toInt(sp.get("guests")),
    city: sp.get("city") ?? "",
    type: sp.get("type") ?? "",
    minPrice: toInt(sp.get("minPrice")),
    maxPrice: toInt(sp.get("maxPrice")),
    amenities: (sp.get("amenities") ?? "").split(",").map(Number).filter(n => Number.isInteger(n) && n > 0),
    sort: sort && SORTS.some(s => s.value === sort) ? sort : "relevance",
  };
}

function buildQuery(f: Filters, page: number, view: View): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.checkIn) p.set("checkIn", f.checkIn);
  if (f.checkOut) p.set("checkOut", f.checkOut);
  if (f.guests) p.set("guests", String(f.guests));
  if (f.city) p.set("city", f.city);
  if (f.type) p.set("type", f.type);
  if (f.minPrice) p.set("minPrice", String(f.minPrice));
  if (f.maxPrice) p.set("maxPrice", String(f.maxPrice));
  if (f.amenities.length) p.set("amenities", f.amenities.join(","));
  if (f.sort !== "relevance") p.set("sort", f.sort);
  if (page > 1) p.set("page", String(page));
  if (view === "map") p.set("view", "map");
  return p.toString();
}

/** Phần query gắn vào link phòng: ngày đã chọn và số khách */
function roomLinkQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.checkIn && f.checkOut && f.checkIn < f.checkOut) {
    p.set("checkIn", f.checkIn);
    p.set("checkOut", f.checkOut);
  }
  if (f.guests > 1) p.set("guests", String(f.guests));
  return p.toString();
}

/** 650000 → "650k", 1600000 → "1,6tr" (nhãn giá trên bản đồ) */
function priceLabel(v: number): string {
  if (v >= 1_000_000) return `${(Math.round(v / 100_000) / 10).toLocaleString("vi-VN")}tr`;
  return `${Math.round(v / 1000)}k`;
}

type ListedRoom = Room & { isAvailable: boolean };

export default function DiscoveryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-100" />}>
      <CustomerDiscovery />
    </Suspense>
  );
}

function CustomerDiscovery() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sp = searchParams.toString();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [amenityList, setAmenityList] = useState<Amenity[]>([]);
  const [recommendations, setRecommendations] = useState<RoomRecommendationDto[]>([]);
  // Phòng đã kín cho khoảng ngày `key` ("checkIn|checkOut"); chỉ dùng khi key khớp ngày đang chọn
  const [unavailable, setUnavailable] = useState<{ key: string; ids: Set<number> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [nearMe, setNearMe] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [today] = useState(() => isoDay(0));

  // Bộ lọc đọc từ link (trang chủ gửi q, checkIn, checkOut, guests, city)
  const [filters, setFilters] = useState<Filters>(() => parseFilters(searchParams));
  const filtersKey = JSON.stringify(filters);
  const [pageState, setPageState] = useState(() => ({ key: filtersKey, page: Math.max(1, toInt(searchParams.get("page"))) }));
  const [view, setView] = useState<View>(() => (searchParams.get("view") === "map" ? "map" : "list"));
  const [activeId, setActiveId] = useState<number | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const update = (patch: Partial<Filters>) => setFilters(f => ({ ...f, ...patch }));
  // Đổi bộ lọc thì về trang 1
  const requestedPage = pageState.key === filtersKey ? pageState.page : 1;

  useEffect(() => {
    let alive = true;
    Promise.all([
      RoomService.getAllRooms(),
      StatisticsService.getRoomRecommendations().catch(() => [] as RoomRecommendationDto[]),
    ])
      .then(([roomData, recommendationData]) => {
        if (!alive) return;
        setRooms(roomData);
        setRecommendations(recommendationData);
      })
      .catch(err => {
        console.error("Failed to load rooms", err);
        toast.error("Không tải được danh sách phòng, vui lòng thử lại");
      })
      .finally(() => alive && setLoading(false));
    RoomService.getAmenities()
      .then(list => alive && setAmenityList(list))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Giữ link luôn khớp bộ lọc (để chia sẻ được); chờ người dùng gõ xong mới đổi link
  const written = useRef(sp);
  const query = buildQuery(filters, requestedPage, view);
  useEffect(() => {
    if (query === written.current) return;
    const t = setTimeout(() => {
      written.current = query;
      router.replace(query ? `/discovery?${query}` : "/discovery", { scroll: false });
    }, 350);
    return () => clearTimeout(t);
  }, [query, router]);

  // Link đổi từ bên ngoài (bấm menu, nút quay lại): đọc lại bộ lọc từ link
  useEffect(() => {
    if (sp === written.current) return;
    written.current = sp;
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      const params = new URLSearchParams(sp);
      const next = parseFilters(params);
      setFilters(next);
      setPageState({ key: JSON.stringify(next), page: Math.max(1, toInt(params.get("page"))) });
      setView(params.get("view") === "map" ? "map" : "list");
    });
    return () => {
      alive = false;
    };
  }, [sp]);

  // Quay về gợi ý thường (không theo vị trí)
  const resetRecommendations = () => {
    setLocating(true);
    StatisticsService.getRoomRecommendations()
      .then(data => {
        setRecommendations(data);
        setNearMe(false);
      })
      .catch(() => toast.error("Không tải được gợi ý, vui lòng thử lại"))
      .finally(() => setLocating(false));
  };

  // Gợi ý theo vị trí hiện tại: chỉ hỏi quyền khi người dùng bấm nút
  const recommendNearMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Trình duyệt của bạn không hỗ trợ lấy vị trí");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        StatisticsService.getRoomRecommendations({ lat: pos.coords.latitude, lng: pos.coords.longitude })
          .then(data => {
            setRecommendations(data);
            setNearMe(true);
          })
          .catch(() => toast.error("Không tải được gợi ý gần bạn, vui lòng thử lại"))
          .finally(() => setLocating(false));
      },
      err => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          toast.error("Bạn chưa cho phép xem vị trí. Hãy bật quyền vị trí cho trang này trong cài đặt trình duyệt rồi thử lại.", { duration: 6000 });
        } else if (err.code === err.TIMEOUT) {
          toast.error("Lấy vị trí quá lâu. Bạn kiểm tra kết nối mạng rồi thử lại nhé.");
        } else {
          toast.error("Không xác định được vị trí của bạn lúc này. Bạn kiểm tra thiết bị đã bật định vị chưa.");
        }
      },
      { timeout: 10000, maximumAge: 600000 },
    );
  };

  const { checkIn, checkOut } = filters;
  const datesValid = !!checkIn && !!checkOut && checkIn < checkOut;
  const dateKey = datesValid ? `${checkIn}|${checkOut}` : "";

  useEffect(() => {
    if (!dateKey) return;
    let alive = true;
    const [from, to] = dateKey.split("|");
    RoomService.getAvailability(from, to)
      .then(res => alive && setUnavailable({ key: dateKey, ids: new Set(res.unavailableRoomIds) }))
      .catch(err => console.error("Failed to check availability", err));
    return () => {
      alive = false;
    };
  }, [dateKey]);

  const unavailableIds = useMemo(
    () => (dateKey && unavailable?.key === dateKey ? unavailable.ids : new Set<number>()),
    [dateKey, unavailable],
  );

  // Thành phố lấy từ dữ liệu phòng đang mở bán (gộp tên có dấu / không dấu)
  const cities = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const r of rooms) {
      const c = r.propertyLocation?.trim();
      if (!c) continue;
      const key = normalizeText(c);
      const prev = byKey.get(key);
      if (!prev || (normalizeText(prev) === prev && normalizeText(c) !== c)) byKey.set(key, c);
    }
    return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "vi"));
  }, [rooms]);
  const cityOption = filters.city ? cities.find(c => normalizeText(c) === normalizeText(filters.city)) ?? filters.city : "";

  const roomTypes = useMemo(
    () => Array.from(new Set(rooms.map(r => r.roomType).filter((t): t is string => !!t))),
    [rooms],
  );
  const maxCapacity = useMemo(() => Math.max(6, ...rooms.map(r => r.capacity || 0)), [rooms]);

  const processedRooms = useMemo<ListedRoom[]>(() => {
    const q = normalizeText(filters.q);
    const city = normalizeText(filters.city);
    const list = rooms
      .filter(room => {
        const haystack = [room.name, room.propertyName, room.propertyLocation, room.fullAddress].map(normalizeText);
        if (q && !haystack.some(text => text.includes(q))) return false;
        if (city && !normalizeText(room.propertyLocation).includes(city) && !normalizeText(room.fullAddress).includes(city)) return false;
        if (filters.type && room.roomType !== filters.type) return false;
        if (filters.minPrice && room.basePrice < filters.minPrice) return false;
        if (filters.maxPrice && room.basePrice > filters.maxPrice) return false;
        if (filters.guests && (room.capacity || 0) < filters.guests) return false;
        if (filters.amenities.length) {
          const has = new Set((room.amenities ?? []).map(a => a.id));
          if (!filters.amenities.every(id => has.has(id))) return false;
        }
        return true;
      })
      .map(room => ({ ...room, isAvailable: !unavailableIds.has(room.id) }));

    if (filters.sort === "price_asc") list.sort((a, b) => a.basePrice - b.basePrice);
    else if (filters.sort === "price_desc") list.sort((a, b) => b.basePrice - a.basePrice);
    else if (filters.sort === "rating") list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    // Phòng đã kín trong ngày đã chọn xếp cuối
    return list.sort((a, b) => Number(b.isAvailable) - Number(a.isAvailable));
  }, [rooms, filters, unavailableIds]);

  const availableCount = processedRooms.filter(r => r.isAvailable).length;
  const totalPages = Math.max(1, Math.ceil(processedRooms.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const pageRooms = processedRooms.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Phòng đề xuất: theo thứ tự điểm của backend, chỉ lấy phòng đang hiển thị công khai
  const recommendedRooms = useMemo(() => {
    const byId = new Map(rooms.map(r => [r.id, r]));
    return recommendations
      .map(rec => ({ room: byId.get(rec.roomId), rec }))
      .filter((x): x is { room: Room; rec: RoomRecommendationDto } => !!x.room)
      .slice(0, MAX_RECOMMENDATIONS);
  }, [rooms, recommendations]);

  // Link phòng kèm ngày / số khách đã chọn
  const linkQuery = roomLinkQuery(filters);
  const roomHref = (id: number) => (linkQuery ? `/rooms/${id}?${linkQuery}` : `/rooms/${id}`);

  // Ghim bản đồ: gộp các phòng cùng toạ độ (cùng cơ sở) thành một ghim, nhãn là giá thấp nhất
  const { markers, unplaced } = useMemo(() => {
    const groups = new Map<string, ListedRoom[]>();
    let missing = 0;
    for (const r of processedRooms) {
      if (typeof r.latitude !== "number" || typeof r.longitude !== "number" || (!r.latitude && !r.longitude)) {
        missing++;
        continue;
      }
      const key = `${r.latitude.toFixed(5)},${r.longitude.toFixed(5)}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    const list: MapMarker[] = [];
    for (const group of groups.values()) {
      const cheapest = group.reduce((a, b) => (b.basePrice < a.basePrice ? b : a));
      const single = group.length === 1;
      list.push({
        id: group[0].id,
        lat: group[0].latitude!,
        lng: group[0].longitude!,
        label: single ? priceLabel(cheapest.basePrice) : `${priceLabel(cheapest.basePrice)} · ${group.length} phòng`,
        title: single ? group[0].name : `${group[0].propertyName ?? "Cơ sở"} · ${group.length} phòng`,
        href: single ? (linkQuery ? `/rooms/${group[0].id}?${linkQuery}` : `/rooms/${group[0].id}`) : undefined,
      });
    }
    return { markers: list, unplaced: missing };
  }, [processedRooms, linkQuery]);

  const onMarkerClick = (id: number | string) => {
    const roomId = Number(id);
    setActiveId(roomId);
    if (window.matchMedia("(min-width: 1024px)").matches) {
      document.getElementById(`map-room-${roomId}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  };

  const goToPage = (p: number) => {
    setPageState({ key: filtersKey, page: p });
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const changeCheckIn = (value: string) => {
    update({ checkIn: value, checkOut: value && checkOut && checkOut <= value ? isoDay(1, new Date(`${value}T00:00:00`)) : checkOut });
  };

  const toggleAmenity = (id: number) =>
    update({ amenities: filters.amenities.includes(id) ? filters.amenities.filter(a => a !== id) : [...filters.amenities, id] });

  const resetFilters = () => setFilters(EMPTY_FILTERS);
  const advancedCount =
    (filters.type ? 1 : 0) + (filters.city ? 1 : 0) + (filters.minPrice || filters.maxPrice ? 1 : 0) + filters.amenities.length;
  const activeRoom = activeId ? processedRooms.find(r => r.id === activeId) : undefined;
  // Ghim đang chọn: ghim chung toạ độ với phòng đang chọn (nhiều phòng cùng cơ sở dùng chung một ghim)
  const activeMarkerId = activeRoom ? markers.find(m => m.lat === activeRoom.latitude && m.lng === activeRoom.longitude)?.id ?? null : null;

  return (
    <div className="min-h-screen bg-slate-100 pb-20">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-8">
        {/* Thanh tìm kiếm */}
        <section className="mb-10">
          <form
            onSubmit={e => {
              e.preventDefault();
              setShowFilters(false);
              resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="flex flex-col lg:flex-row gap-3 bg-white p-4 sm:p-5 rounded-3xl shadow-xl shadow-indigo-100 border border-slate-100"
          >
            <label className="flex-[2] flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-2xl border border-transparent focus-within:border-primary transition-all">
              <span className="material-symbols-outlined text-primary text-2xl">location_on</span>
              <span className="flex flex-col flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-500 leading-none mb-1">Khu vực / tên phòng</span>
                <input
                  className="bg-transparent border-none p-0 focus:ring-0 text-sm font-bold w-full placeholder:text-slate-400 text-slate-900"
                  placeholder="Hà Nội, Sa Pa, hoặc tên chỗ ở..."
                  type="text"
                  value={filters.q}
                  onChange={e => update({ q: e.target.value })}
                />
              </span>
            </label>

            <div className="flex-[1.4] flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-2xl border border-transparent focus-within:border-primary transition-all">
              <span className="material-symbols-outlined text-primary text-2xl">calendar_month</span>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-500 leading-none mb-1">Ngày nhận – trả phòng</span>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    aria-label="Ngày nhận phòng"
                    min={today}
                    className="bg-transparent border-none p-0 focus:ring-0 text-xs font-bold w-full min-w-0 text-slate-900"
                    value={checkIn}
                    onChange={e => changeCheckIn(e.target.value)}
                  />
                  <span className="text-slate-300">|</span>
                  <input
                    type="date"
                    aria-label="Ngày trả phòng"
                    min={checkIn ? isoDay(1, new Date(`${checkIn}T00:00:00`)) : today}
                    className="bg-transparent border-none p-0 focus:ring-0 text-xs font-bold w-full min-w-0 text-slate-900"
                    value={checkOut}
                    onChange={e => update({ checkOut: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <label className="lg:w-40 flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-2xl border border-transparent focus-within:border-primary transition-all">
              <span className="material-symbols-outlined text-primary text-2xl">group</span>
              <span className="flex flex-col flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-500 leading-none mb-1">Số khách</span>
                <select
                  value={filters.guests}
                  onChange={e => update({ guests: Number(e.target.value) })}
                  className="bg-transparent border-none p-0 pr-6 focus:ring-0 text-sm font-bold text-slate-900"
                >
                  <option value={0}>Bất kỳ</option>
                  {Array.from({ length: Math.max(maxCapacity, filters.guests) }, (_, i) => (
                    <option key={i + 1} value={i + 1}>{i + 1} khách</option>
                  ))}
                </select>
              </span>
            </label>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                aria-expanded={showFilters}
                className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-all border border-slate-200 font-bold text-sm"
              >
                <span className="material-symbols-outlined text-xl">tune</span>
                Bộ lọc
                {advancedCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-black text-white">{advancedCount}</span>
                )}
              </button>

              <button type="submit" className="flex-1 lg:flex-none bg-primary hover:bg-primary/90 text-white rounded-2xl px-6 lg:px-8 py-3 font-black flex items-center justify-center gap-2 transition-all shadow-xl shadow-primary/25 active:scale-95">
                <span className="material-symbols-outlined text-2xl">search</span>
                Tìm kiếm
              </button>
            </div>
          </form>

          {showFilters && (
            <div className="mt-4 p-5 sm:p-6 bg-white rounded-3xl border border-slate-100 animate-in slide-in-from-top-4 duration-300 shadow-2xl space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <div>
                  <h4 className="text-sm font-black text-slate-700 mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-lg text-primary">payments</span>
                    Giá mỗi đêm (đ)
                  </h4>
                  <div className="flex items-center gap-3 px-4 py-2 bg-slate-50 rounded-2xl border border-slate-100">
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={filters.minPrice || ""}
                      onChange={e => update({ minPrice: toInt(e.target.value) })}
                      className="w-full bg-transparent border-none p-0 text-sm font-bold focus:ring-0 placeholder:text-slate-400"
                      placeholder="Từ"
                    />
                    <span className="text-slate-400 font-black">→</span>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={filters.maxPrice || ""}
                      onChange={e => update({ maxPrice: toInt(e.target.value) })}
                      className="w-full bg-transparent border-none p-0 text-sm font-bold focus:ring-0 placeholder:text-slate-400"
                      placeholder="Đến"
                    />
                  </div>
                  {(filters.minPrice > 0 || filters.maxPrice > 0) && (
                    <p className="mt-2 text-xs font-bold text-slate-500">
                      {filters.minPrice ? formatVnd(filters.minPrice) : "0 đ"} – {filters.maxPrice ? formatVnd(filters.maxPrice) : "không giới hạn"}
                    </p>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-black text-slate-700 mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-lg text-primary">meeting_room</span>
                    Loại phòng
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {["", ...roomTypes].map(type => (
                      <button
                        key={type || "all"}
                        type="button"
                        onClick={() => update({ type })}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border-2 ${
                          filters.type === type
                            ? "bg-primary border-primary text-white shadow-lg shadow-primary/20"
                            : "bg-slate-50 border-transparent text-slate-600 hover:border-slate-200"
                        }`}
                      >
                        {type || "Tất cả"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-black text-slate-700 mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-lg text-primary">location_city</span>
                    Tỉnh / thành phố
                  </h4>
                  <div className="relative">
                    <select
                      value={cityOption}
                      onChange={e => update({ city: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary appearance-none py-3 px-4 text-slate-900 cursor-pointer"
                    >
                      <option value="">Tất cả các tỉnh</option>
                      {cityOption && !cities.includes(cityOption) && <option value={cityOption}>{cityOption}</option>}
                      {cities.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">expand_more</span>
                  </div>
                </div>
              </div>

              {amenityList.length > 0 && (
                <div>
                  <h4 className="text-sm font-black text-slate-700 mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-lg text-primary">checklist</span>
                    Tiện nghi <span className="font-medium text-slate-400">(phòng có đủ các mục đã chọn)</span>
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {amenityList.map(a => {
                      const { icon, label } = amenityDisplay(a);
                      const on = filters.amenities.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => toggleAmenity(a.id)}
                          aria-pressed={on}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border-2 transition-all ${
                            on ? "bg-primary/10 border-primary text-primary" : "bg-slate-50 border-transparent text-slate-600 hover:border-slate-200"
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">{on ? "check" : icon}</span>
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button type="button" onClick={resetFilters} className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50">
                  Xoá bộ lọc
                </button>
                <button type="button" onClick={() => setShowFilters(false)} className="px-5 py-2.5 rounded-xl bg-slate-900 text-sm font-bold text-white hover:bg-slate-800">
                  Xem {processedRooms.length} phòng
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Phòng đề xuất (SRS 2b) */}
        {!loading && recommendedRooms.length > 0 && (
          <section className="mb-12">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">auto_awesome</span>
                <h3 className="text-lg font-black text-slate-900">{nearMe ? "Gợi ý gần bạn" : "Gợi ý cho bạn"}</h3>
              </div>
              {nearMe ? (
                <button
                  type="button"
                  onClick={resetRecommendations}
                  disabled={locating}
                  className="flex items-center gap-1 text-sm font-bold text-slate-500 hover:text-primary hover:underline disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                  Bỏ lọc gần tôi
                </button>
              ) : (
                <button
                  type="button"
                  onClick={recommendNearMe}
                  disabled={locating}
                  className="flex items-center gap-1 text-sm font-bold text-primary hover:underline disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-base">my_location</span>
                  {locating ? "Đang lấy vị trí..." : "Gợi ý gần tôi"}
                </button>
              )}
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
              {recommendedRooms.map(({ room, rec }) => {
                const img = getImageUrl(room.mainImageUrl);
                return (
                  <Link
                    key={room.id}
                    href={roomHref(room.id)}
                    className="snap-start shrink-0 w-56 bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all overflow-hidden"
                  >
                    <div className="h-32 bg-slate-100">
                      {img ? (
                        <img src={img} alt={room.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="material-symbols-outlined text-slate-300 text-4xl">hotel</span>
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <p className="font-black text-slate-900 text-sm line-clamp-1">{room.name}</p>
                      <p className="text-xs text-slate-400 font-bold line-clamp-1">{room.propertyLocation || "Vị trí không xác định"}</p>
                      {rec.reason && <p className="text-[11px] text-emerald-600 font-bold line-clamp-1 mt-1">{rec.reason}</p>}
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm font-black text-primary">{formatVnd(room.basePrice)}<span className="text-xs font-bold text-slate-400">/đêm</span></span>
                        <span className="flex items-center gap-0.5 text-xs font-black text-slate-700">
                          <span className="material-symbols-outlined text-sm text-amber-500">star</span>
                          {room.rating ? room.rating.toFixed(1) : "Mới"}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Kết quả */}
        <div ref={resultsRef} className="scroll-mt-24 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-1">
              {loading ? "Đang tìm phòng..." : `Tìm thấy ${processedRooms.length} phòng`}
            </h2>
            {datesValid ? (
              <p className="text-sm font-bold text-slate-500">
                {formatDate(checkIn)} – {formatDate(checkOut)} · <span className="text-green-600">{availableCount} phòng còn trống</span>
              </p>
            ) : (
              <p className="text-sm font-medium text-slate-500">Chọn ngày để xem phòng nào còn trống.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2">
              <span className="material-symbols-outlined text-lg text-slate-400">sort</span>
              <span className="sr-only">Sắp xếp</span>
              <select
                value={filters.sort}
                onChange={e => update({ sort: e.target.value as Sort })}
                className="border-none bg-transparent p-0 pr-6 text-sm font-bold text-slate-700 focus:ring-0"
              >
                {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            <div className="flex rounded-2xl border border-slate-200 bg-white p-1" role="group" aria-label="Kiểu xem">
              {([["list", "grid_view", "Danh sách"], ["map", "map", "Bản đồ"]] as const).map(([v, icon, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-bold transition-colors ${
                    view === v ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">{icon}</span>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse flex flex-col">
                <div className="aspect-[4/3] bg-slate-200 rounded-3xl mb-4"></div>
                <div className="h-6 bg-slate-200 rounded-lg w-3/4 mb-2"></div>
                <div className="h-4 bg-slate-200 rounded-lg w-1/2"></div>
              </div>
            ))}
          </section>
        ) : processedRooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 px-6 bg-white rounded-[3rem] border-2 border-dashed border-slate-200 text-center">
            <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6">
              <span className="material-symbols-outlined text-slate-300 text-6xl">search_off</span>
            </div>
            <p className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Chưa thấy phòng phù hợp</p>
            <p className="text-slate-500 font-bold max-w-sm mb-8">Hãy thử nới bộ lọc hoặc tìm ở một khu vực khác gần đó bạn nhé.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-10 py-4 bg-primary text-white rounded-2xl font-black shadow-2xl shadow-primary/30 hover:scale-105 active:scale-95 transition-all"
            >
              Xoá tất cả bộ lọc
            </button>
          </div>
        ) : view === "map" ? (
          <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="order-1 lg:order-2 lg:sticky lg:top-24 lg:self-start space-y-3">
              <MapView markers={markers} activeId={activeMarkerId} onMarkerClick={onMarkerClick} className="h-[360px] lg:h-[calc(100vh-8rem)]" />
              {unplaced > 0 && (
                <p className="text-xs font-medium text-slate-500">{unplaced} phòng chưa có vị trí trên bản đồ (vẫn có trong danh sách).</p>
              )}
              {activeRoom && (
                <div className="lg:hidden">
                  <CompactRoomCard room={activeRoom} href={roomHref(activeRoom.id)} active selectedAmenities={filters.amenities} />
                </div>
              )}
            </div>
            <div className="order-2 lg:order-1 space-y-3 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:pr-2">
              {processedRooms.map(room => (
                <div key={room.id} id={`map-room-${room.id}`} onMouseEnter={() => setActiveId(room.id)}>
                  <CompactRoomCard room={room} href={roomHref(room.id)} active={room.id === activeId} selectedAmenities={filters.amenities} />
                </div>
              ))}
            </div>
          </section>
        ) : (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
              {pageRooms.map(room => (
                <RoomCard key={room.id} room={room} href={roomHref(room.id)} selectedAmenities={filters.amenities} />
              ))}
            </section>

            {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={goToPage} />}
          </>
        )}
      </main>
    </div>
  );
}

/** Tối đa 3 tiện nghi thật của phòng, ưu tiên các mục khách đang lọc */
function topAmenities(room: Room, selected: number[]) {
  const list = [...(room.amenities ?? [])].sort((a, b) => Number(selected.includes(b.id)) - Number(selected.includes(a.id)));
  return { shown: list.slice(0, 3), more: Math.max(0, list.length - 3) };
}

function AmenityChips({ room, selected }: { room: Room; selected: number[] }) {
  const { shown, more } = topAmenities(room, selected);
  if (!shown.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map(a => {
        const { icon, label } = amenityDisplay(a);
        return (
          <span key={a.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
            <span className="material-symbols-outlined text-sm">{icon}</span>
            {label}
          </span>
        );
      })}
      {more > 0 && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-black text-primary">+{more}</span>}
    </div>
  );
}

function RatingBadge({ rating }: { rating?: number }) {
  return (
    <span className="flex items-center gap-0.5 text-xs font-black text-slate-900">
      <span className="material-symbols-outlined text-sm text-amber-500" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
      {rating ? rating.toFixed(1) : "Mới"}
    </span>
  );
}

function RoomCard({ room, href, selectedAmenities }: { room: ListedRoom; href: string; selectedAmenities: number[] }) {
  const image = getImageUrl(room.mainImageUrl);
  return (
    <div className={`group relative transition-all duration-500 ${!room.isAvailable ? "opacity-80" : ""}`}>
      <Link href={href} className="block">
        <div className="relative aspect-[4/3] rounded-3xl overflow-hidden mb-4 bg-white shadow-xl shadow-slate-200/50 group-hover:shadow-2xl group-hover:shadow-primary/10 transition-all duration-500 group-hover:-translate-y-1 border border-slate-100">
          {image ? (
            <img
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-[1.5s]"
              alt={room.name}
              src={image}
              loading="lazy"
              onError={e => {
                (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1590490359683-658d3d23f972?auto=format&fit=crop&w=800&q=80";
              }}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50">
              <span className="material-symbols-outlined text-slate-200 text-6xl mb-2">hotel</span>
              <span className="text-xs font-bold text-slate-300">Chưa có ảnh</span>
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
            <span className="px-2.5 py-1 bg-white/20 backdrop-blur-md rounded-lg text-[11px] font-bold text-white border border-white/20">
              {room.roomType || "Tiêu chuẩn"}
            </span>
          </div>

          <div className="absolute top-3 left-3 px-3 py-1.5 bg-white/90 backdrop-blur-md rounded-xl shadow">
            <RatingBadge rating={room.rating} />
          </div>

          {!room.isAvailable && (
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center">
              <div className="px-5 py-2 bg-white text-slate-900 rounded-full text-sm font-black shadow-2xl">Hết phòng ngày này</div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 px-1">
          <div>
            <h3 className="font-black text-lg text-slate-900 group-hover:text-primary transition-colors line-clamp-1">{room.name}</h3>
            <p className="flex items-center gap-1 text-slate-500 text-xs font-bold">
              <span className="material-symbols-outlined text-sm text-slate-400">near_me</span>
              <span className="line-clamp-1">{[room.propertyName, room.propertyLocation].filter(Boolean).join(" · ") || "Vị trí không xác định"}</span>
            </p>
          </div>
          <AmenityChips room={room} selected={selectedAmenities} />
          <div className="flex items-end justify-between gap-2">
            <p>
              <span className="text-xl font-black text-slate-900">{formatVnd(room.basePrice)}</span>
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
      <FavoriteButton roomId={room.id} className="absolute right-3 top-3" />
    </div>
  );
}

function CompactRoomCard({ room, href, active, selectedAmenities }: { room: ListedRoom; href: string; active?: boolean; selectedAmenities: number[] }) {
  const image = getImageUrl(room.mainImageUrl);
  return (
    <div className={`relative flex gap-3 rounded-3xl border bg-white p-3 transition-all ${active ? "border-primary ring-2 ring-primary/30 shadow-lg" : "border-slate-100 shadow-sm hover:shadow-md"} ${!room.isAvailable ? "opacity-75" : ""}`}>
      <Link href={href} className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:w-36">
        {image ? (
          <img src={image} alt={room.name} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="material-symbols-outlined absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-4xl text-slate-300">hotel</span>
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2 pr-10">
          <Link href={href} className="line-clamp-1 font-black text-slate-900 hover:text-primary">{room.name}</Link>
        </div>
        <p className="line-clamp-1 text-xs font-bold text-slate-500">{[room.propertyName, room.propertyLocation].filter(Boolean).join(" · ")}</p>
        <AmenityChips room={room} selected={selectedAmenities} />
        <div className="mt-auto flex items-end justify-between gap-2">
          <p>
            <span className="font-black text-slate-900">{formatVnd(room.basePrice)}</span>
            <span className="text-xs font-bold text-slate-400">/đêm</span>
          </p>
          {room.isAvailable ? <RatingBadge rating={room.rating} /> : <span className="text-xs font-bold text-red-500">Hết phòng</span>}
        </div>
      </div>
      <FavoriteButton roomId={room.id} className="absolute right-3 top-3" />
    </div>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  // 1 … 4 5 6 … 12
  const pages: (number | "gap")[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== "gap") pages.push("gap");
  }
  const btn = "flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-bold transition-colors";
  return (
    <nav className="mt-14 flex flex-wrap items-center justify-center gap-2" aria-label="Phân trang">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}
        className={`${btn} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40`} aria-label="Trang trước">
        <span className="material-symbols-outlined text-lg">chevron_left</span>
      </button>
      {pages.map((p, i) =>
        p === "gap" ? (
          <span key={`gap${i}`} className="px-1 text-slate-400">…</span>
        ) : (
          <button key={p} type="button" onClick={() => onChange(p)} aria-current={p === page ? "page" : undefined}
            className={`${btn} ${p === page ? "bg-primary text-white shadow-lg shadow-primary/20" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
            {p}
          </button>
        ),
      )}
      <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}
        className={`${btn} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40`} aria-label="Trang sau">
        <span className="material-symbols-outlined text-lg">chevron_right</span>
      </button>
    </nav>
  );
}
