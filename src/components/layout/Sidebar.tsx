"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getImageUrl } from "@/lib/image-utils";
import { roleLabel } from "@/lib/roles";
import { useAuth } from '@/hooks/useAuth';
import { usePathname } from 'next/navigation';

/** Header phát sự kiện này khi bấm nút menu trên điện thoại */
export const TOGGLE_SIDEBAR_EVENT = "staymaster:toggle-sidebar";

type NavItem = { href: string; icon: string; label: string };

const ADMIN_NAV: NavItem[] = [
  { href: '/admin/dashboard', icon: 'analytics', label: 'Tổng quan' },
  { href: '/admin/bookings', icon: 'receipt_long', label: 'Quản lý đơn' },
  { href: '/admin/users', icon: 'group', label: 'Người dùng' },
  { href: '/admin/listings', icon: 'corporate_fare', label: 'Duyệt phòng' },
  { href: '/admin/reviews', icon: 'reviews', label: 'Đánh giá' },
  { href: '/admin/finance', icon: 'account_balance_wallet', label: 'Tài chính' },
  { href: '/admin/revenue', icon: 'bar_chart', label: 'Báo cáo doanh thu' },
  { href: '/admin/inbox', icon: 'inbox', label: 'Hòm thư hỗ trợ' },
  { href: '/admin/logs', icon: 'history', label: 'Nhật ký thao tác' },
  { href: '/admin/settings', icon: 'tune', label: 'Cấu hình' },
];

const PARTNER_NAV: NavItem[] = [
  { href: '/business/dashboard', icon: 'dashboard', label: 'Tổng quan' },
  { href: '/business/checkin-out', icon: 'person_check', label: 'Check-in/Check-out' },
  { href: '/business/calendar', icon: 'calendar_month', label: 'Lịch phòng' },
  { href: '/business/listings', icon: 'list_alt', label: 'Cơ sở & phòng' },
  { href: '/business/inbox', icon: 'inbox', label: 'Hòm thư' },
  { href: '/business/reviews', icon: 'reviews', label: 'Đánh giá' },
  { href: '/business/payments', icon: 'payments', label: 'Số dư & rút tiền' },
  { href: '/business/revenue', icon: 'monitoring', label: 'Báo cáo doanh thu' },
];

const PARTNER_SUPPORT: NavItem[] = [
  { href: '/business/settings', icon: 'settings', label: 'Cài đặt' },
  { href: '/business/help', icon: 'help', label: 'Trợ giúp' },
];

export function Sidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = user?.role?.toLowerCase() === 'admin';

  useEffect(() => {
    const toggle = () => setMobileOpen(o => !o);
    window.addEventListener(TOGGLE_SIDEBAR_EVENT, toggle);
    return () => window.removeEventListener(TOGGLE_SIDEBAR_EVENT, toggle);
  }, []);

  // Đổi trang thì đóng menu trên điện thoại
  useEffect(() => {
    const t = setTimeout(() => setMobileOpen(false), 0);
    return () => clearTimeout(t);
  }, [pathname]);

  const isActive = (path: string) => {
    if (path === '/admin/dashboard' || path === '/business/dashboard') {
      return pathname === path;
    }
    return pathname.startsWith(path);
  };

  const linkClass = (path: string) =>
    `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors focus:outline-none ${
      isActive(path) ? "bg-primary/10 text-primary font-bold" : "text-slate-600 hover:bg-slate-50"
    }`;

  const renderLinks = (items: NavItem[]) => items.map(item => (
    <Link key={item.href} className={linkClass(item.href)} href={item.href}>
      <span className="material-symbols-outlined">{item.icon}</span>
      <span>{item.label}</span>
    </Link>
  ));

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 bg-slate-900/40 z-[55] md:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={`w-64 bg-white border-r border-slate-200 flex-col h-screen top-0 z-[56] ${
        mobileOpen ? "fixed left-0 flex shadow-2xl" : "hidden md:flex md:sticky"
      }`}>
        <Link href="/" className="p-6 flex items-center hover:opacity-80 transition-all">
          <div className="h-14 w-auto overflow-hidden flex-shrink-0">
            <img src="/images/image.png" className="h-full w-auto object-contain" alt="Logo StayMaster" />
          </div>
          <div className="ml-2 flex flex-col justify-center border-l border-slate-200 pl-3">
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{isAdmin ? 'Trang quản trị' : 'Kênh chủ nhà'}</p>
          </div>
        </Link>
        <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto">
          {isAdmin ? renderLinks(ADMIN_NAV) : (
            <>
              {renderLinks(PARTNER_NAV)}
              <div className="pt-4 pb-2 px-4">
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Hỗ trợ</p>
              </div>
              {renderLinks(PARTNER_SUPPORT)}
            </>
          )}
        </nav>
        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center gap-3 p-2 rounded-lg">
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
            <button type="button" onClick={logout} title="Đăng xuất" aria-label="Đăng xuất"
              className="h-9 w-9 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">logout</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
