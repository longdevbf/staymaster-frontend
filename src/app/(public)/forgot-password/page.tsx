"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService } from "@/services/auth.service";
import { ApiError } from "@/lib/api-client";
import { loadPublicSettings } from "@/lib/settings";
import type { PublicSettings } from "@/types/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [noEmail, setNoEmail] = useState(false);

  useEffect(() => {
    let alive = true;
    loadPublicSettings().then(s => alive && setSettings(s));
    return () => {
      alive = false;
    };
  }, []);
  // Server không gửi email: hướng dẫn liên hệ hỗ trợ để được cấp mật khẩu tạm
  const emailOff = noEmail || settings?.emailEnabled === false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await AuthService.forgotPassword(email.trim());
      if ((res as { emailEnabled?: boolean }).emailEnabled === false) setNoEmail(true);
      else setSentMessage(res.message);
    } catch (error) {
      setErrorMsg(error instanceof ApiError ? error.message : "Không gửi được yêu cầu, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center p-6 sm:p-12">
      <div className="w-full max-w-[460px] bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-extrabold text-slate-900 mb-2">Quên mật khẩu</h1>

        {!settings ? (
          <div className="h-40 animate-pulse rounded-lg bg-slate-100" />
        ) : emailOff ? (
          <div className="space-y-4">
            <p className="text-slate-600">
              Bạn liên hệ StayMaster, báo email hoặc số điện thoại đã đăng ký. Chúng tôi kiểm tra rồi cấp cho bạn một
              <b> mật khẩu tạm</b>; bạn đăng nhập bằng mật khẩu đó và đổi mật khẩu mới trong Hồ sơ.
            </p>
            <div className="grid gap-2">
              {settings.supportPhone && (
                <a href={`tel:${settings.supportPhone.replace(/\s+/g, "")}`}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 font-bold text-slate-900 hover:bg-slate-50">
                  <span className="material-symbols-outlined text-primary">call</span>{settings.supportPhone}
                </a>
              )}
              {settings.supportEmail && (
                <a href={`mailto:${settings.supportEmail}`}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 font-bold text-slate-900 hover:bg-slate-50">
                  <span className="material-symbols-outlined text-primary">mail</span>{settings.supportEmail}
                </a>
              )}
            </div>
          </div>
        ) : sentMessage ? (
          <div className="p-4 bg-green-50 text-green-700 rounded-lg text-sm font-semibold mb-6">{sentMessage}</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <p className="text-slate-500">Nhập email đã đăng ký. Chúng tôi sẽ gửi link đặt lại mật khẩu, có hiệu lực 30 phút.</p>
            {errorMsg && <div className="p-4 bg-red-50 text-red-700 rounded-lg text-sm font-semibold">{errorMsg}</div>}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700" htmlFor="email">Email</label>
              <input
                id="email"
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                placeholder="name@example.com"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3.5 rounded-lg transition-colors disabled:opacity-50"
            >
              {loading ? "Đang gửi..." : "Gửi link đặt lại mật khẩu"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-500">
          <Link href="/login" className="text-primary font-bold hover:underline">Quay lại đăng nhập</Link>
        </p>
      </div>
    </main>
  );
}
