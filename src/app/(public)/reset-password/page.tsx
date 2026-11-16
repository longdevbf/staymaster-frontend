"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthService } from "@/services/auth.service";
import { ApiError } from "@/lib/api-client";

function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (password !== confirm) {
      setErrorMsg("Mật khẩu xác nhận không khớp");
      return;
    }
    setLoading(true);
    try {
      await AuthService.resetPassword(token, password, confirm);
      setDone(true);
    } catch (error) {
      setErrorMsg(error instanceof ApiError ? error.message : "Không đặt lại được mật khẩu, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <p className="p-4 bg-red-50 text-red-700 rounded-lg text-sm font-semibold">
        Link không hợp lệ. Vui lòng mở đúng link trong email hoặc <Link href="/forgot-password" className="underline">yêu cầu link mới</Link>.
      </p>
    );
  }

  if (done) {
    return (
      <div className="space-y-6">
        <p className="p-4 bg-green-50 text-green-700 rounded-lg text-sm font-semibold">Đặt lại mật khẩu thành công.</p>
        <Link href="/login" className="block text-center w-full bg-primary hover:bg-primary/90 text-white font-bold py-3.5 rounded-lg">
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {errorMsg && <div className="p-4 bg-red-50 text-red-700 rounded-lg text-sm font-semibold">{errorMsg}</div>}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700" htmlFor="password">Mật khẩu mới</label>
        <input id="password" required minLength={6} type="password" autoComplete="new-password" value={password}
          onChange={e => setPassword(e.target.value)}
          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none" />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700" htmlFor="confirm">Nhập lại mật khẩu mới</label>
        <input id="confirm" required minLength={6} type="password" autoComplete="new-password" value={confirm}
          onChange={e => setConfirm(e.target.value)}
          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none" />
      </div>
      <button type="submit" disabled={loading}
        className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3.5 rounded-lg transition-colors disabled:opacity-50">
        {loading ? "Đang lưu..." : "Đặt mật khẩu mới"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex-1 flex items-center justify-center p-6 sm:p-12">
      <div className="w-full max-w-[460px] bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-extrabold text-slate-900 mb-6">Đặt mật khẩu mới</h1>
        <Suspense fallback={<p className="text-slate-500">Đang tải...</p>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </main>
  );
}
