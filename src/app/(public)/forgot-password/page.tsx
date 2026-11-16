"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthService } from "@/services/auth.service";
import { ApiError } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await AuthService.forgotPassword(email.trim());
      setSentMessage(res.message);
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
        <p className="text-slate-500 mb-6">Nhập email đã đăng ký. Chúng tôi sẽ gửi link đặt lại mật khẩu, có hiệu lực 30 phút.</p>

        {sentMessage ? (
          <div className="p-4 bg-green-50 text-green-700 rounded-lg text-sm font-semibold mb-6">{sentMessage}</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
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
