"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { getImageUrl } from "@/lib/image-utils";
import { roleLabel } from "@/lib/roles";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { TOGGLE_SIDEBAR_EVENT } from "@/components/layout/Sidebar";

export function Header() {
  const { user } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const isAdmin = user?.role?.toLowerCase() === "admin";

  // Tìm theo mã đơn, tên khách, tên phòng: admin → Quản lý đơn, chủ nhà → Check-in/out
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(isAdmin ? `/admin/bookings?search=${encodeURIComponent(q)}` : `/business/checkin-out?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-4 md:px-8 sticky top-0 z-50 w-full transition-all duration-300">
      <button type="button" onClick={() => window.dispatchEvent(new Event(TOGGLE_SIDEBAR_EVENT))} aria-label="Mở menu"
        className="md:hidden mr-2 h-10 w-10 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600">
        <span className="material-symbols-outlined">menu</span>
      </button>
      <form onSubmit={search} className="flex items-center gap-4 flex-1 max-w-xl" role="search">
        <div className="relative w-full">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl focus:ring-2 focus:ring-primary/50 text-sm focus:outline-none"
            placeholder="Tìm mã đơn, tên khách hoặc tên phòng rồi nhấn Enter"
            type="search"
            aria-label="Tìm đơn đặt phòng"
          />
        </div>
      </form>

      <div className="flex items-center gap-4 md:gap-6 ml-4">
        <NotificationBell />

        <div className="hidden md:flex flex-col items-end">
          <span className="text-sm font-bold text-slate-900 line-clamp-1">{user?.fullName || 'Khách'}</span>
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{roleLabel(user?.role)}</span>
        </div>

        <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold overflow-hidden border border-primary/20">
          {user?.avatar ? (
            <img src={getImageUrl(user.avatar) ?? undefined} className="w-full h-full object-cover" alt="Ảnh đại diện" />
          ) : (
            user?.fullName?.charAt(0).toUpperCase() || 'U'
          )}
        </div>
      </div>
    </header>
  );
}
