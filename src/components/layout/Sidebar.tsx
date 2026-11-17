"use client";

import Link from 'next/link';
import { getImageUrl } from "@/lib/image-utils";
import { roleLabel } from "@/lib/roles";
import { useAuth } from '@/hooks/useAuth';
import { usePathname } from 'next/navigation';

export function Sidebar() {
  const { user } = useAuth();
  const pathname = usePathname();

  const isActive = (path: string) => {
    if (path === '/admin/dashboard' || path === '/business/dashboard') {
      return pathname === path;
    }
    return pathname.startsWith(path);
  };

  const getLinkClass = (path: string) => {
    const baseClass = "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors focus:outline-none";
    const activeClass = "bg-primary/10 text-primary font-bold";
    const inactiveClass = "text-slate-600 hover:bg-slate-50";
    
    return `${baseClass} ${isActive(path) ? activeClass : inactiveClass}`;
  };

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col sticky top-0 h-screen">
      <Link href="/" className="p-6 flex items-center hover:opacity-80 transition-all">
        <div className="h-14 w-auto overflow-hidden flex-shrink-0">
          <img src="/images/image.png" className="h-full w-auto object-contain" alt="Logo StayMaster" />
        </div>
        <div className="ml-2 flex flex-col justify-center border-l border-slate-200 pl-3">
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{user?.role?.toLowerCase() === 'admin' ? 'Trang quản trị' : 'Kênh chủ nhà'}</p>
        </div>
      </Link>
      <nav className="flex-1 px-4 py-4 space-y-1">
        {user?.role?.toLowerCase() === 'admin' ? (
          <>
            <Link className={getLinkClass('/admin/dashboard')} href="/admin/dashboard">
              <span className="material-symbols-outlined">analytics</span>
              <span>Tổng quan</span>
            </Link>
            <Link className={getLinkClass('/admin/users')} href="/admin/users">
              <span className="material-symbols-outlined">group</span>
              <span>Quản lý người dùng</span>
            </Link>
             <Link className={getLinkClass('/admin/listings')} href="/admin/listings">
              <span className="material-symbols-outlined">corporate_fare</span>
              <span>Quản lý phòng</span>
            </Link>
             <Link className={getLinkClass('/admin/finance')} href="/admin/finance">
              <span className="material-symbols-outlined">account_balance_wallet</span>
              <span>Tài chính</span>
            </Link>
            <Link className={getLinkClass('/admin/revenue')} href="/admin/revenue">
              <span className="material-symbols-outlined">bar_chart</span>
              <span>Báo cáo doanh thu</span>
            </Link>
            <Link className={getLinkClass('/admin/inbox')} href="/admin/inbox">
              <span className="material-symbols-outlined">inbox</span>
              <span>Hòm thư hỗ trợ</span>
            </Link>
            <Link className={getLinkClass('/admin/logs')} href="/admin/logs">
              <span className="material-symbols-outlined">history</span>
              <span>Nhật ký thao tác</span>
            </Link>
          </>
        ) : (
          <>
            <Link className={getLinkClass('/business/dashboard')} href="/business/dashboard">
              <span className="material-symbols-outlined">dashboard</span>
              <span>Tổng quan</span>
            </Link>
            <Link className={getLinkClass('/business/checkin-out')} href="/business/checkin-out">
              <span className="material-symbols-outlined">person_check</span>
              <span>Check-in/Check-out</span>
            </Link>
            <Link className={getLinkClass('/business/listings')} href="/business/listings">
              <span className="material-symbols-outlined">list_alt</span>
              <span>Cơ sở lưu trú</span>
            </Link>
            <Link className={getLinkClass('/business/inbox')} href="/business/inbox">
              <span className="material-symbols-outlined">inbox</span>
              <span>Hòm thư</span>
            </Link>
            <Link className={getLinkClass('/business/payments')} href="/business/payments">
              <span className="material-symbols-outlined">payments</span>
              <span>Doanh thu</span>
            </Link>
          </>
        )}
        {user?.role?.toLowerCase() !== 'admin' && (
          <>
            <div className="pt-4 pb-2 px-4">
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Hỗ trợ</p>
            </div>
            <Link className={getLinkClass('/business/settings')} href="/business/settings">
              <span className="material-symbols-outlined">settings</span>
              <span>Cài đặt</span>
            </Link>
            <Link className={getLinkClass('/business/help')} href="/business/help">
              <span className="material-symbols-outlined">help</span>
              <span>Trợ giúp</span>
            </Link>
          </>
        )}
      </nav>
      <div className="p-4 border-t border-slate-200">
        <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer">
          <div className="h-10 w-10 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden border border-slate-100 shadow-sm flex-shrink-0">
            {user?.avatar ? (
              <img src={getImageUrl(user.avatar) ?? undefined} className="w-full h-full object-cover" alt="Ảnh đại diện" />
            ) : (
              <span className="material-symbols-outlined text-slate-400">person</span>
            )}
          </div>
          <div className="flex-1 overflow-hidden">
            <p className="text-sm font-bold truncate">{user?.fullName || 'Khách'}</p>
            <p className="text-xs text-slate-500 truncate">{roleLabel(user?.role, 'Người dùng')}</p>
          </div>
          <span className="material-symbols-outlined text-slate-400 text-sm">unfold_more</span>
        </div>
      </div>
    </aside>
  );
}
