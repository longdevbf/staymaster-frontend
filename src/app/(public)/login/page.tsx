"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { AuthService } from "@/services/auth.service";
import { ApiError } from "@/lib/api-client";
import { percent, usePublicSettings } from "@/lib/settings";
import { PhotoBackdrop } from "@/components/ui/PhotoBackdrop";

type ViewMode = "login" | "register_c" | "register_b";

/** ?mode=register → khách hàng, ?mode=register-partner → doanh nghiệp */
function modeFromParam(value: string | null): ViewMode {
  if (value === "register") return "register_c";
  if (value === "register-partner") return "register_b";
  return "login";
}

const MODE_PARAM: Record<ViewMode, string | null> = {
  login: null,
  register_c: "register",
  register_b: "register-partner",
};

/** Chỉ quay lại đường dẫn trong chính trang web (bắt đầu bằng "/"), không nhận link sang site khác */
function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname === "/login") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function homeFor(role: string | undefined): string {
  const r = role?.toLowerCase();
  if (r === "customer") return "/discovery";
  if (r === "admin") return "/admin/dashboard";
  return "/business/dashboard";
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="flex-1 min-h-[60vh]" />}>
      <LoginRegistration />
    </Suspense>
  );
}

function LoginRegistration() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewMode = modeFromParam(searchParams.get("mode"));
  const nextParam = searchParams.get("next");
  // Bị đưa về đây vì phiên đăng nhập không còn dùng được (api-client.ts)
  const reason = searchParams.get("reason");
  const sessionNotice = reason === "locked"
    ? "Tài khoản của bạn đã bị khoá nên đã được đăng xuất. Liên hệ hỗ trợ nếu bạn cần mở khoá."
    : reason === "expired"
      ? "Phiên đăng nhập đã hết, vui lòng đăng nhập lại."
      : null;
  const settings = usePublicSettings();

  // Ô này nhận email hoặc số điện thoại khi đăng nhập
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ text: string; locked: boolean } | null>(null);

  const setViewMode = (mode: ViewMode) => {
    setError(null);
    const q = new URLSearchParams();
    const m = MODE_PARAM[mode];
    if (m) q.set("mode", m);
    if (nextParam) q.set("next", nextParam);
    const s = q.toString();
    router.replace(s ? `/login?${s}` : "/login", { scroll: false });
  };

  const goAfterAuth = (role: string | undefined) => {
    // Tải lại trang để thanh menu nhận người dùng mới
    window.location.href = safeNext(nextParam) ?? homeFor(role);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (viewMode === "login") {
        const res = await AuthService.login({ email, password });
        goAfterAuth(res?.user?.role);
        return;
      }
      const res = viewMode === "register_c"
        ? await AuthService.registerCustomer({ email, password, fullName, phone })
        : await AuthService.registerPartner({ email, password, fullName: businessName, phone });
      if (res?.token) {
        toast.success("Đăng ký thành công!");
        goAfterAuth(res.user?.role ?? (viewMode === "register_c" ? "customer" : "partner"));
        return;
      }
      toast.success("Đăng ký thành công! Vui lòng đăng nhập.");
      setViewMode("login");
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ text: err.message, locked: err.status === 403 });
      } else {
        setError({ text: "Đã xảy ra lỗi, vui lòng thử lại", locked: false });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center p-4 sm:p-12">
      <div className="w-full max-w-[520px] lg:max-w-[1040px] lg:grid lg:grid-cols-2 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Máy tính: nửa trái là ảnh chỗ nghỉ + vài lợi ích ngắn */}
        <aside className="relative hidden lg:flex flex-col justify-end p-10 min-h-[560px] overflow-hidden">
          <PhotoBackdrop variant="panel" offset={viewMode === "register_b" ? 3 : 0} />
          <div className="relative text-white">
            <p className="text-xs font-black uppercase tracking-wider text-sky-300">
              {viewMode === "register_b" ? "Dành cho chủ nhà" : "StayMaster"}
            </p>
            <p className="mt-2 text-3xl font-black leading-tight">
              {viewMode === "register_b" ? "Đăng phòng miễn phí, nhận khách khắp Việt Nam" : "Nhà nghỉ, khách sạn, homestay khắp Việt Nam"}
            </p>
            <ul className="mt-5 space-y-2.5 text-sm font-medium text-white/90">
              {(viewMode === "register_b"
                ? [
                    "Phòng mới được StayMaster duyệt rồi mới hiện cho khách",
                    `Phí dịch vụ ${percent(settings.serviceFeeRate)} cộng vào hoá đơn của khách`,
                    "Rút tiền về tài khoản ngân hàng của bạn",
                  ]
                : [
                    "Giá hiện đủ phí và thuế trước khi đặt",
                    "Chuyển khoản VietQR, đơn tự xác nhận khi nhận đủ tiền",
                    "Hỏi trợ lý AI hoặc nhắn chủ nhà ngay trên web",
                  ]
              ).map(text => (
                <li key={text} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-lg text-emerald-300">check_circle</span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </aside>
        <div className="min-w-0">
        <div className="p-6 sm:p-8 border-b border-slate-200">
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">
            {viewMode === "login" ? "Chào mừng quay lại" : viewMode === "register_b" ? "Đăng ký làm chủ nhà" : "Tham gia StayMaster"}
          </h1>
          <p className="text-slate-500">
            {viewMode === "login"
              ? safeNextLabel(nextParam)
              : viewMode === "register_b"
                ? "Đăng phòng của bạn và nhận khách trên khắp Việt Nam."
                : "Tạo tài khoản để đặt phòng, lưu phòng yêu thích và theo dõi chuyến đi."}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {!error && sessionNotice && viewMode === "login" && (
            <div className="mb-6 p-4 rounded-xl text-sm font-semibold flex gap-3 bg-amber-50 text-amber-800" role="status">
              <span className="material-symbols-outlined text-xl">{reason === "locked" ? "lock" : "schedule"}</span>
              <p>{sessionNotice}</p>
            </div>
          )}
          {error && (
            <div className={`mb-6 p-4 rounded-xl text-sm font-semibold flex gap-3 ${error.locked ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700"}`} role="alert">
              <span className="material-symbols-outlined text-xl">{error.locked ? "lock" : "error"}</span>
              <div className="space-y-1">
                <p>{error.text}</p>
                {error.locked && (
                  <p className="font-medium">
                    Hỗ trợ:{" "}
                    <a href={`mailto:${settings.supportEmail}`} className="underline">{settings.supportEmail}</a>
                    {settings.supportPhone && (
                      <>
                        {" · "}
                        <a href={`tel:${settings.supportPhone.replace(/\s+/g, "")}`} className="underline">{settings.supportPhone}</a>
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>
          )}

          {viewMode !== "login" && (
            <div className="mb-8">
              <p className="text-sm font-bold text-slate-700 mb-4">Loại tài khoản</p>
              <div className="flex p-1 bg-slate-100 rounded-xl">
                <label className="flex-1 cursor-pointer">
                  <input
                    checked={viewMode === "register_c"}
                    onChange={() => setViewMode("register_c")}
                    className="hidden peer"
                    name="account_type"
                    type="radio"
                  />
                  <div className="text-center py-2.5 rounded-lg text-sm font-semibold transition-all peer-checked:bg-white peer-checked:text-primary peer-checked:shadow-sm text-slate-500">
                    Khách hàng
                  </div>
                </label>
                <label className="flex-1 cursor-pointer">
                  <input
                    checked={viewMode === "register_b"}
                    onChange={() => setViewMode("register_b")}
                    className="hidden peer"
                    name="account_type"
                    type="radio"
                  />
                  <div className="text-center py-2.5 rounded-lg text-sm font-semibold transition-all peer-checked:bg-white peer-checked:text-primary peer-checked:shadow-sm text-slate-500">
                    Chủ nhà / doanh nghiệp
                  </div>
                </label>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {viewMode === "register_c" && (
              <div className="space-y-2">
                <label htmlFor="fullName" className="text-sm font-medium text-slate-700">Họ và tên</label>
                <input
                  id="fullName"
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                  placeholder="Nguyễn Văn A"
                  type="text"
                  autoComplete="name"
                />
              </div>
            )}

            {viewMode === "register_b" && (
              <div className="space-y-2">
                <label htmlFor="businessName" className="text-sm font-medium text-slate-700">Tên cơ sở / doanh nghiệp</label>
                <input
                  id="businessName"
                  required
                  value={businessName}
                  onChange={e => setBusinessName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                  placeholder="Khách sạn Hòa Bình"
                  type="text"
                  autoComplete="organization"
                />
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium text-slate-700">
                {viewMode === "login" ? "Email hoặc số điện thoại" : "Địa chỉ email"}
              </label>
              <input
                id="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                placeholder={viewMode === "login" ? "name@example.com hoặc 0912 345 678" : "name@example.com"}
                type={viewMode === "login" ? "text" : "email"}
                autoComplete={viewMode === "login" ? "username" : "email"}
              />
            </div>

            {viewMode !== "login" && (
              <div className="space-y-2">
                <label htmlFor="phone" className="text-sm font-medium text-slate-700">Số điện thoại</label>
                <input
                  id="phone"
                  required
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                  placeholder="0912 345 678"
                  type="tel"
                  autoComplete="tel"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium text-slate-700">Mật khẩu</label>
                {viewMode === "login" && (
                  <Link href="/forgot-password" className="text-xs font-bold text-primary hover:underline">
                    Quên mật khẩu?
                  </Link>
                )}
              </div>
              <input
                id="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                placeholder="••••••••"
                type="password"
                minLength={viewMode === "login" ? undefined : 6}
                autoComplete={viewMode === "login" ? "current-password" : "new-password"}
              />
              {viewMode !== "login" && <p className="text-xs text-slate-500">Ít nhất 6 ký tự.</p>}
            </div>

            <button
              disabled={loading}
              className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-4 rounded-lg transition-colors mt-4 disabled:opacity-50"
              type="submit"
            >
              {loading ? "Đang xử lý..." : viewMode === "login" ? "Đăng nhập" : "Tạo tài khoản"}
            </button>
          </form>

          <div className="mt-8 text-center border-t border-slate-100 pt-6">
            {viewMode === "login" ? (
              <p className="text-slate-500 text-sm">
                Bạn chưa có tài khoản?{" "}
                <button type="button" onClick={() => setViewMode("register_c")} className="text-primary font-bold hover:underline">
                  Đăng ký ngay
                </button>
              </p>
            ) : (
              <p className="text-slate-500 text-sm">
                Bạn đã có tài khoản?{" "}
                <button type="button" onClick={() => setViewMode("login")} className="text-primary font-bold hover:underline">
                  Đăng nhập ngay
                </button>
              </p>
            )}
          </div>
        </div>
        </div>
      </div>
    </main>
  );
}

/** Lời nhắc trên form đăng nhập: nói rõ khi khách được đưa tới từ trang đặt phòng */
function safeNextLabel(next: string | null): string {
  if (next?.startsWith("/booking") || next?.startsWith("/rooms/")) return "Đăng nhập để tiếp tục đặt phòng.";
  if (next?.startsWith("/my-bookings")) return "Đăng nhập để xem đơn đặt phòng của bạn.";
  return "Đăng nhập để tiếp tục.";
}
