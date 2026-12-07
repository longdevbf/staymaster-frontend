"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { getImageUrl } from "@/lib/image-utils";
import { roleLabel } from "@/lib/roles";
import { ApiError, errorMessage } from "@/lib/api-client";
import { formatVnd } from "@/lib/format";
import { toggleFavorite, useFavoriteIds } from "@/lib/favorites";
import { UserService } from "@/services/user.service";
import { UploadService } from "@/services/upload.service";
import { FavoriteService } from "@/services/favorite.service";
import { AuthService } from "@/services/auth.service";
import { PhotoBackdrop } from "@/components/ui/PhotoBackdrop";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/hooks/useAuth";
import type { ChangePasswordRequest, Room, UpdateProfileRequest } from "@/types/api";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
type Tab = "info" | "security" | "favorites";
const TAB_KEYS: Tab[] = ["info", "security", "favorites"];

const inputClass = "w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all";

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20 text-slate-500">Đang tải hồ sơ...</div>}>
      <ProfileContent />
    </Suspense>
  );
}

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, updateProfile } = useAuth();
  const isCustomer = !user?.role || user.role.toLowerCase() === "customer";
  const requested = searchParams.get("tab") as Tab | null;
  const tab: Tab = requested && TAB_KEYS.includes(requested) && (requested !== "favorites" || isCustomer) ? requested : "info";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savedAvatar, setSavedAvatar] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState<UpdateProfileRequest>({
    fullName: "",
    phone: "",
    cccd: "",
    address: "",
    avatar: "",
  });
  const [passFormData, setPassFormData] = useState<ChangePasswordRequest>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const loadProfile = useCallback(async () => {
    try {
      // Chưa đăng nhập: trang hiện lời mời đăng nhập, không cần gọi API (tránh lỗi 401)
      if (!localStorage.getItem("access_token")) return;
      const data = await UserService.getProfile();
      if (data) {
        const fullName = data.fullName || "";
        const avatar = data.avatar || "";
        setFormData({
          fullName,
          phone: data.phone || "",
          cccd: data.cccd || "",
          address: data.address || "",
          avatar,
        });
        setSavedAvatar(avatar);
        // Chỉ ghi đè ảnh khi có giá trị, để không xoá ảnh đang dùng từ lúc đăng nhập
        updateProfile({ fullName, ...(avatar ? { avatar } : {}) });
      }
    } catch (error) {
      console.error("Failed to load profile:", error);
    } finally {
      setLoading(false);
    }
  }, [updateProfile]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const setTab = (next: Tab) => router.replace(next === "info" ? "/profile" : `/profile?tab=${next}`, { scroll: false });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await UserService.updateProfile(formData);
      updateProfile({ fullName: formData.fullName, avatar: formData.avatar || undefined });
      toast.success("Đã cập nhật hồ sơ");
      loadProfile();
    } catch (error) {
      toast.error(errorMessage(error, "Không cập nhật được hồ sơ"));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passFormData.newPassword !== passFormData.confirmPassword) {
      toast.error("Mật khẩu mới nhập lại không khớp");
      return;
    }
    setSavingPass(true);
    try {
      await AuthService.changePassword(passFormData);
      toast.success("Đã đổi mật khẩu");
      setPassFormData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      toast.error(errorMessage(error, "Không đổi được mật khẩu"));
    } finally {
      setSavingPass(false);
    }
  };

  const pickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Chỉ nhận file ảnh (JPG, PNG, WEBP, GIF)");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Ảnh tối đa 5 MB, bạn chọn ảnh nhỏ hơn nhé");
      return;
    }
    setUploading(true);
    try {
      const { url } = await UploadService.uploadImage(file);
      setFormData(f => ({ ...f, avatar: url }));
      toast.success("Đã tải ảnh lên. Bấm \"Lưu thay đổi\" để dùng ảnh này.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Không tải được ảnh lên, vui lòng thử lại");
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20 text-slate-500">Đang tải hồ sơ...</div>;
  }

  if (!user) {
    const next = tab === "info" ? "/profile" : `/profile?tab=${tab}`;
    return (
      <div className="flex justify-center p-20 flex-col items-center gap-4">
        <span className="material-symbols-outlined text-4xl text-slate-300">account_circle</span>
        <p className="text-slate-500 font-medium">Vui lòng đăng nhập để xem hồ sơ.</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-all font-bold">
          Đăng nhập
        </Link>
      </div>
    );
  }

  const shownAvatar = getImageUrl(formData.avatar || user.avatar);
  const avatarChanged = (formData.avatar || "") !== savedAvatar;
  const tabs: { key: Tab; icon: string; label: string; short: string; hint: string }[] = [
    { key: "info", icon: "badge", label: "Thông tin cá nhân", short: "Thông tin", hint: "Tên, số điện thoại, ảnh đại diện" },
    { key: "security", icon: "lock", label: "Mật khẩu", short: "Mật khẩu", hint: "Đổi mật khẩu đăng nhập" },
    ...(isCustomer ? [{ key: "favorites" as Tab, icon: "favorite", label: "Phòng đã lưu", short: "Đã lưu", hint: "Các phòng bạn bấm tim" }] : []),
  ];
  const current = tabs.find(t => t.key === tab) ?? tabs[0];

  return (
    <main className="max-w-6xl mx-auto py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      {/* Đầu trang: ảnh bìa + tên */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="relative h-24 sm:h-28 overflow-hidden">
          <PhotoBackdrop variant="cover" />
        </div>
        <div className="px-5 sm:px-8 pb-5 flex items-end gap-4 relative">
          <div className="-mt-10 h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-full border-4 border-white bg-white shadow-sm">
            <UserAvatar name={user.fullName || user.email} src={shownAvatar} className="h-full w-full rounded-full text-3xl" />
          </div>
          <div className="min-w-0 flex-1 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{user.fullName}</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold
                ${user.role === "admin" ? "bg-purple-100 text-purple-700" :
                  user.role === "partner" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}`}>
                {roleLabel(user.role)}
              </span>
            </div>
            <p className="text-sm text-slate-500 break-all">{user.email}</p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:items-start">
        {/* Danh sách mục: cột trái trên máy tính, thanh ngang trên điện thoại */}
        <nav aria-label="Mục hồ sơ" className="min-w-0 lg:sticky lg:top-24">
          <div role="tablist" className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar rounded-2xl bg-white border border-slate-200 p-1.5 lg:p-2">
            {tabs.map(t => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`flex flex-1 lg:flex-none flex-col lg:flex-row items-center gap-0.5 lg:gap-3 rounded-xl px-2 lg:px-3 py-2 lg:py-2.5 text-left text-xs lg:text-sm font-bold transition-colors ${
                  tab === t.key ? "bg-primary/10 text-primary" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="material-symbols-outlined text-xl" style={tab === t.key ? { fontVariationSettings: "'FILL' 1" } : undefined}>{t.icon}</span>
                <span className="whitespace-nowrap lg:hidden">{t.short}</span>
                <span className="whitespace-nowrap hidden lg:inline">{t.label}</span>
              </button>
            ))}
            {isCustomer && (
              <Link
                href="/my-bookings"
                className="flex flex-1 lg:flex-none flex-col lg:flex-row items-center gap-0.5 lg:gap-3 rounded-xl px-2 lg:px-3 py-2 lg:py-2.5 text-xs lg:text-sm font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:mt-1 lg:border-t lg:border-slate-100 lg:pt-3.5"
              >
                <span className="material-symbols-outlined text-xl">receipt_long</span>
                <span className="whitespace-nowrap lg:hidden">Đơn của tôi</span>
                <span className="whitespace-nowrap hidden lg:inline">Đơn đặt phòng</span>
                <span className="material-symbols-outlined ml-auto hidden text-base text-slate-400 lg:inline">arrow_forward</span>
              </Link>
            )}
          </div>
        </nav>

        <section className="min-w-0">
          <div className="mb-4">
            <h2 className="text-lg font-black text-slate-900">{current.label}</h2>
            <p className="text-sm text-slate-500">{current.hint}</p>
          </div>

          {tab === "favorites" ? (
            <FavoritesSection />
          ) : tab === "security" ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-7">
              <form onSubmit={handlePasswordSubmit} className="space-y-5 max-w-xl">
                <div className="space-y-2">
                  <label htmlFor="currentPassword" className="text-sm font-semibold text-slate-700">Mật khẩu hiện tại</label>
                  <input
                    id="currentPassword"
                    required
                    type="password"
                    autoComplete="current-password"
                    className={inputClass}
                    value={passFormData.currentPassword}
                    onChange={e => setPassFormData({ ...passFormData, currentPassword: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="newPassword" className="text-sm font-semibold text-slate-700">Mật khẩu mới</label>
                  <input
                    id="newPassword"
                    required
                    minLength={6}
                    type="password"
                    autoComplete="new-password"
                    className={inputClass}
                    value={passFormData.newPassword}
                    onChange={e => setPassFormData({ ...passFormData, newPassword: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="confirmPassword" className="text-sm font-semibold text-slate-700">Nhập lại mật khẩu mới</label>
                  <input
                    id="confirmPassword"
                    required
                    minLength={6}
                    type="password"
                    autoComplete="new-password"
                    className={inputClass}
                    value={passFormData.confirmPassword}
                    onChange={e => setPassFormData({ ...passFormData, confirmPassword: e.target.value })}
                  />
                </div>
                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={savingPass}
                    className="px-6 py-3 bg-slate-900 text-white font-bold rounded-xl hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    {savingPass && <span className="material-symbols-outlined animate-spin text-sm">sync</span>}
                    {savingPass ? "Đang cập nhật..." : "Đổi mật khẩu"}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-5 sm:p-7 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="relative h-20 w-20 shrink-0">
                    <UserAvatar name={formData.fullName || user.fullName} src={shownAvatar} className="h-20 w-20 rounded-full text-2xl" />
                    {uploading && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/70">
                        <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                      </span>
                    )}
                  </div>
                  <div className="space-y-2 min-w-0">
                    <p className="text-sm font-semibold text-slate-700">
                      Ảnh đại diện
                      {avatarChanged && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">Chưa lưu</span>}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        disabled={uploading}
                        className="flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-lg">upload</span>
                        {uploading ? "Đang tải lên..." : "Tải ảnh lên"}
                      </button>
                      {formData.avatar && (
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, avatar: "" })}
                          className="rounded-xl px-3 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100"
                        >
                          Bỏ ảnh
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">JPG, PNG, WEBP hoặc GIF, tối đa 5 MB.</p>
                    <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={pickAvatar} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label htmlFor="fullName" className="text-sm font-semibold text-slate-700">Họ và tên</label>
                    <input
                      id="fullName"
                      required
                      type="text"
                      className={inputClass}
                      value={formData.fullName}
                      onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="phone" className="text-sm font-semibold text-slate-700">Số điện thoại</label>
                    <input
                      id="phone"
                      type="tel"
                      className={inputClass}
                      value={formData.phone || ""}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="cccd" className="text-sm font-semibold text-slate-700">Số CCCD</label>
                    <input
                      id="cccd"
                      type="text"
                      inputMode="numeric"
                      className={inputClass}
                      value={formData.cccd || ""}
                      onChange={e => setFormData({ ...formData, cccd: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label htmlFor="address" className="text-sm font-semibold text-slate-700">Địa chỉ</label>
                    <input
                      id="address"
                      type="text"
                      className={inputClass}
                      value={formData.address || ""}
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-5 sm:px-7 py-4">
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-6 py-3 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {saving && <span className="material-symbols-outlined animate-spin text-sm">sync</span>}
                  {saving ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

/** Danh sách phòng đã lưu; bỏ tim thì thẻ mờ đi (bấm lại để lưu lại) */
function FavoritesSection() {
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [touched, setTouched] = useState<Set<number>>(() => new Set());
  const favIds = useFavoriteIds();

  useEffect(() => {
    let alive = true;
    FavoriteService.list()
      .then(list => alive && setRooms(list))
      .catch(() => {
        if (!alive) return;
        setFailed(true);
        setRooms([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = (roomId: number) => {
    setTouched(prev => new Set(prev).add(roomId));
    void toggleFavorite(roomId);
  };

  if (!rooms) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {[0, 1, 2].map(i => <div key={i} className="h-64 animate-pulse rounded-3xl bg-slate-200" />)}
      </div>
    );
  }

  if (!rooms.length) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-16 text-center">
        <span className="material-symbols-outlined text-5xl text-slate-300">favorite</span>
        <p className="text-lg font-black text-slate-900">{failed ? "Không tải được danh sách phòng đã lưu" : "Bạn chưa lưu phòng nào"}</p>
        <p className="max-w-sm text-sm text-slate-500">Bấm biểu tượng trái tim trên phòng bạn thích để xem lại nhanh ở đây.</p>
        <Link href="/discovery" className="mt-2 rounded-2xl bg-primary px-6 py-3 text-sm font-bold text-white hover:bg-primary/90">
          Khám phá phòng
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
      {rooms.map(room => {
        const removed = touched.has(room.id) && !favIds.has(room.id);
        const image = getImageUrl(room.mainImageUrl);
        return (
          <div key={room.id} className="group relative">
            <Link
              href={`/rooms/${room.id}`}
              className={`block overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl ${removed ? "opacity-60" : ""}`}
            >
              <div className="relative aspect-[4/3] bg-slate-100">
                <span className="material-symbols-outlined absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl text-slate-300">hotel</span>
                {image && (
                  <img src={image} alt={room.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    onError={e => { e.currentTarget.style.display = "none"; }} />
                )}
                {removed && (
                  <span className="absolute left-3 top-3 rounded-full bg-slate-900/80 px-2.5 py-1 text-[11px] font-bold text-white">Đã bỏ lưu</span>
                )}
              </div>
              <div className="space-y-1 p-4">
                <p className="line-clamp-1 font-black text-slate-900">{room.name}</p>
                <p className="line-clamp-1 text-xs font-bold text-slate-500">
                  {[room.propertyName, room.propertyLocation].filter(Boolean).join(" · ")}
                </p>
                <div className="flex items-end justify-between pt-2">
                  <p>
                    <span className="text-lg font-black text-primary">{formatVnd(room.basePrice)}</span>
                    <span className="text-xs font-bold text-slate-400">/đêm</span>
                  </p>
                  <span className="flex items-center gap-0.5 text-xs font-black text-slate-700">
                    <span className="material-symbols-outlined text-sm text-amber-500" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    {room.rating ? room.rating.toFixed(1) : "Mới"}
                  </span>
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => toggle(room.id)}
              aria-label={removed ? "Lưu lại phòng" : "Bỏ lưu phòng"}
              aria-pressed={!removed}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow backdrop-blur transition-transform hover:scale-110"
            >
              <span className={`material-symbols-outlined ${removed ? "" : "text-rose-500"}`} style={{ fontVariationSettings: `'FILL' ${removed ? 0 : 1}` }}>
                favorite
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
