"use client";
/* eslint-disable @next/next/no-img-element -- ảnh lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { formatVnd } from "@/lib/format";
import { getImageUrl } from "@/lib/image-utils";
import { usePublicSettings } from "@/lib/settings";
import { confirmDialog } from "@/components/ui/dialog";
import { PropertyEditor } from "@/components/partner/PropertyEditor";
import { RoomEditor } from "@/components/partner/RoomEditor";
import { ROOM_STATE_CLASS, ROOM_STATE_LABEL, roomState } from "@/components/partner/room-status";
import { PropertyService, propertyMissing, type Property } from "@/services/property.service";
import { RoomService } from "@/services/room.service";
import type { Amenity, Room } from "@/types/api";

const FALLBACK_ROOM = "https://images.unsplash.com/photo-1590490359683-658d3d23f972?auto=format&fit=crop&w=800&q=80";

function hhmm(v?: string | null, fallback = "") {
  const m = /^(\d{1,2}):(\d{2})/.exec(v ?? "");
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : fallback;
}

function fullAddress(p: Property) {
  const parts = [p.detailedAddress, p.ward, p.district, p.city]
    .map(v => (v ?? "").trim())
    .filter(v => v && v !== "Chưa cập nhật");
  return parts.join(", ");
}

export default function BusinessListingsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <BusinessListings />
    </Suspense>
  );
}

function Spinner() {
  return (
    <div className="flex flex-col items-center justify-center py-32">
      <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
      <p className="text-slate-500 font-bold">Đang tải...</p>
    </div>
  );
}

function BusinessListings() {
  const router = useRouter();
  const editParam = useSearchParams().get("edit");
  const settings = usePublicSettings();

  const [property, setProperty] = useState<Property | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  // null = làm theo URL (?edit=property mở sẵn hộp sửa cơ sở)
  const [propertyOpen, setPropertyOpen] = useState<boolean | null>(null);
  const [seenEdit, setSeenEdit] = useState(editParam);
  if (editParam !== seenEdit) {
    setSeenEdit(editParam);
    setPropertyOpen(null);
  }
  // undefined = đóng, null = phòng mới
  const [editingRoom, setEditingRoom] = useState<Room | null | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const p = await PropertyService.getMyProperty();
      setProperty(p ?? null);
      setRooms(p ? (await RoomService.getMyListings()) ?? [] : []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setProperty(null);
        setRooms([]);
      } else {
        toast.error(err instanceof ApiError ? err.message : "Không tải được danh sách phòng");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    RoomService.getAmenities().then(setAmenities).catch(() => setAmenities([]));
  }, [load]);

  const showPropertyEditor = !!property && (propertyOpen ?? editParam === "property");

  const closePropertyEditor = () => {
    setPropertyOpen(false);
    if (editParam) router.replace("/business/listings", { scroll: false });
  };

  const deleteRoom = async (room: Room) => {
    const ok = await confirmDialog({
      title: `Xoá phòng “${room.name}”?`,
      message: "Phòng sẽ không còn hiện cho khách. Các đơn cũ vẫn được giữ lại.",
      confirmText: "Xoá phòng",
      danger: true,
    });
    if (!ok) return;
    setBusyId(room.id);
    try {
      const res = await RoomService.deleteRoom(room.id);
      toast.success(res?.message || "Đã xoá phòng");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Xoá phòng thất bại");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Spinner />;

  if (!property) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-center gap-6">
        <div className="h-24 w-24 bg-primary/10 rounded-full flex items-center justify-center text-primary">
          <span className="material-symbols-outlined text-5xl">storefront</span>
        </div>
        <div className="max-w-md space-y-2">
          <h1 className="text-3xl font-black text-slate-900">Chào mừng đối tác!</h1>
          <p className="text-slate-500">
            Tài khoản của bạn chưa có cơ sở lưu trú. Quản trị viên StayMaster sẽ tạo cơ sở cho bạn, sau đó bạn đăng phòng và nhận đơn ngay tại đây.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 text-sm text-left space-y-2 w-full max-w-sm">
          <p className="font-bold text-slate-900">Liên hệ để tạo cơ sở</p>
          <a href={`tel:${settings.supportPhone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 text-slate-600 hover:text-primary">
            <span className="material-symbols-outlined text-base">call</span>{settings.supportPhone}
          </a>
          <a href={`mailto:${settings.supportEmail}`} className="flex items-center gap-2 text-slate-600 hover:text-primary break-all">
            <span className="material-symbols-outlined text-base">mail</span>{settings.supportEmail}
          </a>
        </div>
        <Link href="/lien-he" className="px-6 py-3 bg-primary text-white font-bold rounded-2xl shadow-lg shadow-primary/25 hover:bg-primary/90">
          Gửi yêu cầu hỗ trợ
        </Link>
      </div>
    );
  }

  const missing = propertyMissing(property);
  const address = fullAddress(property);

  return (
    <>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">Cơ sở &amp; phòng</h1>
          <p className="text-slate-500 mt-1">Thông tin cơ sở, đăng phòng mới và theo dõi trạng thái duyệt.</p>
        </div>

        {/* Hồ sơ cơ sở */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row gap-5">
          <div className="w-full sm:w-48 h-40 sm:h-32 shrink-0 rounded-2xl overflow-hidden bg-slate-100 flex items-center justify-center text-slate-400">
            {property.imageUrl ? (
              <img src={getImageUrl(property.imageUrl) ?? ""} alt={property.name} className="w-full h-full object-cover" />
            ) : (
              <span className="material-symbols-outlined text-4xl">image</span>
            )}
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-xl font-black text-slate-900 break-words">{property.name}</h2>
                {property.type && property.type !== "Chưa cập nhật" && <p className="text-sm text-slate-500">{property.type}</p>}
              </div>
              <button
                onClick={() => setPropertyOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:border-primary hover:text-primary"
                title="Sửa thông tin cơ sở"
              >
                <span className="material-symbols-outlined text-[18px]">edit_square</span>
                Sửa thông tin cơ sở
              </button>
            </div>
            <p className="text-sm text-slate-600 flex items-start gap-1.5">
              <span className="material-symbols-outlined text-base text-slate-400 mt-0.5">location_on</span>
              <span className="min-w-0 break-words">{address || "Chưa có địa chỉ"}</span>
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base text-slate-400">login</span>
                Nhận phòng từ <b>{hhmm(property.defaultCheckInTime, "14:00")}</b>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base text-slate-400">logout</span>
                Trả phòng trước <b>{hhmm(property.defaultCheckOutTime, "12:00")}</b>
              </span>
              {property.averageRating ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  <b>{property.averageRating.toFixed(1)}</b> ({property.totalReviews ?? 0} đánh giá)
                </span>
              ) : null}
            </div>
          </div>
        </section>

        {missing.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="material-symbols-outlined text-amber-600">info</span>
            <p className="flex-1 text-sm text-amber-800">
              Hồ sơ cơ sở còn thiếu <b>{missing.join(", ")}</b>. Bổ sung để cơ sở hiện đúng khi khách tìm theo thành phố và gợi ý gần tôi.
            </p>
            <button onClick={() => setPropertyOpen(true)} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 shrink-0">
              Bổ sung ngay
            </button>
          </div>
        )}

        {/* Danh sách phòng */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black text-slate-900">Phòng ({rooms.length})</h2>
            <button
              onClick={() => setEditingRoom(null)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-bold rounded-2xl shadow-lg shadow-primary/25 hover:bg-primary/90 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">add_circle</span>
              Tạo bài đăng mới
            </button>
          </div>

          {rooms.length === 0 ? (
            <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 py-16 px-6 text-center text-slate-500 space-y-3">
              <span className="material-symbols-outlined text-5xl text-slate-300">bed</span>
              <p className="font-bold text-slate-700">Chưa có phòng nào</p>
              <p className="text-sm">Đăng phòng đầu tiên, quản trị viên duyệt xong là khách đặt được.</p>
              <button onClick={() => setEditingRoom(null)} className="text-primary text-sm font-bold hover:underline">Đăng phòng ngay</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-5">
              {rooms.map(room => {
                const state = roomState(room);
                const cover = room.mainImageUrl || room.imageUrls?.[0];
                const photoCount = room.imageUrls?.length ?? 0;
                return (
                  <article key={room.id} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="relative h-44 bg-slate-100">
                      <img
                        src={getImageUrl(cover) || FALLBACK_ROOM}
                        alt={room.name}
                        className="w-full h-full object-cover"
                        onError={e => { (e.target as HTMLImageElement).src = FALLBACK_ROOM; }}
                      />
                      <span className={`absolute top-3 left-3 px-2.5 py-1 rounded-full border text-xs font-bold ${ROOM_STATE_CLASS[state]}`}>
                        {ROOM_STATE_LABEL[state]}
                      </span>
                      {photoCount > 0 && (
                        <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-black/60 text-white text-xs font-bold inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm">photo_library</span>{photoCount}
                        </span>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col gap-3">
                      <div className="min-w-0">
                        <h3 className="font-black text-slate-900 text-lg leading-tight break-words">{room.name || "Phòng chưa đặt tên"}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {room.roomCode}{room.roomType ? ` · ${room.roomType}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <p className="text-lg font-black text-slate-900">{formatVnd(room.basePrice)}<span className="text-xs font-semibold text-slate-500"> / đêm</span></p>
                        {room.weekendPrice ? (
                          <p className="text-xs text-slate-600">T6, T7: <b>{formatVnd(room.weekendPrice)}</b></p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-sm text-slate-400">group</span>{room.capacity} người</span>
                        {room.bedCount ? <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-sm text-slate-400">bed</span>{room.bedCount} giường</span> : null}
                        {room.area ? <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-sm text-slate-400">square_foot</span>{room.area} m²</span> : null}
                      </div>

                      {state === "rejected" && (
                        <div className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs text-red-700 space-y-1">
                          <p><b>Lý do từ chối:</b> {room.rejectReason || "Quản trị viên không ghi lý do."}</p>
                          <p className="text-red-600">Sửa phòng để gửi duyệt lại.</p>
                        </div>
                      )}
                      {state === "pending" && (
                        <p className="text-xs text-amber-700">Đang chờ quản trị viên duyệt. Khách chưa thấy phòng này.</p>
                      )}
                      {state === "hidden" && (
                        <p className="text-xs text-slate-500">Quản trị viên đã tạm ẩn phòng này. Liên hệ hỗ trợ nếu cần hiển thị lại.</p>
                      )}

                      <div className="mt-auto pt-3 border-t border-slate-100 flex items-center gap-2">
                        <button
                          onClick={() => setEditingRoom(room)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-black"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                          Sửa phòng
                        </button>
                        {state === "visible" && (
                          <Link href={`/rooms/${room.id}`} target="_blank"
                            className="h-10 w-10 rounded-xl border border-slate-200 text-slate-500 hover:text-primary hover:border-primary flex items-center justify-center"
                            title="Xem trang phòng như khách" aria-label="Xem trang phòng">
                            <span className="material-symbols-outlined text-[20px]">visibility</span>
                          </Link>
                        )}
                        <button
                          onClick={() => deleteRoom(room)}
                          disabled={busyId === room.id}
                          className="h-10 w-10 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 flex items-center justify-center disabled:opacity-50"
                          title="Xoá phòng" aria-label={`Xoá phòng ${room.name}`}
                        >
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {showPropertyEditor && (
        <PropertyEditor
          property={property}
          onClose={closePropertyEditor}
          onSaved={async () => {
            closePropertyEditor();
            await load();
          }}
        />
      )}

      {editingRoom !== undefined && (
        <RoomEditor
          key={editingRoom?.id ?? "new"}
          room={editingRoom}
          propertyId={property.id}
          amenities={amenities}
          onClose={() => setEditingRoom(undefined)}
          onSaved={async () => {
            setEditingRoom(undefined);
            await load();
          }}
        />
      )}
    </>
  );
}
