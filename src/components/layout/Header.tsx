"use client";

import { useAuth } from "@/hooks/useAuth";
import { getImageUrl } from "@/lib/image-utils";
import { roleLabel } from "@/lib/roles";

export function Header() {
  const { user } = useAuth();

  return (
    <header className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-50 w-full transition-all duration-300">
      <div className="flex items-center gap-4 flex-1 max-w-xl">
        <div className="relative w-full">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
          <input className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl focus:ring-2 focus:ring-primary/50 text-sm focus:outline-none" placeholder="Tìm đơn đặt phòng, khách hoặc cơ sở lưu trú..." type="text" />
        </div>
      </div>

      <div className="flex items-center gap-6">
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

        <button className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg relative">
          <span className="material-symbols-outlined">notifications</span>
          <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
        </button>
      </div>
    </header>
  );
}
