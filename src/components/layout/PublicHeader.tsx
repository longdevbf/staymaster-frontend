"use client";

import Link from "next/link";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { roleLabel } from "@/lib/roles";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { NotificationBell } from "@/components/notifications/NotificationBell";

export function PublicHeader() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  // Menu điều hướng trên màn hình nhỏ (dưới lg thanh nav ngang bị ẩn)
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navLinks = [
    { name: "Khám phá", href: "/discovery" },
    { name: "Câu hỏi thường gặp", href: "/cau-hoi-thuong-gap" },
    { name: "Liên hệ", href: "/lien-he" },
    ...(!user || user.role?.toLowerCase() === "customer" ? [{ name: "Trở thành chủ nhà", href: "/login?mode=register-partner" }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/80 backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-6 lg:px-12">
        <Link href="/" className="flex items-center hover:opacity-80 transition-opacity">
          <div className="h-12 w-auto overflow-hidden">
            <img src="/images/image.png" className="h-full w-auto object-contain" alt="Logo StayMaster" />
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className={`text-sm font-medium transition-colors hover:text-primary ${
                pathname === link.href ? "text-primary" : "text-slate-600"
              }`}
            >
              {link.name}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsMenuOpen(v => !v)}
            className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label={isMenuOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav"
          >
            <span className="material-symbols-outlined">{isMenuOpen ? "close" : "menu"}</span>
          </button>
          {user ? (
            <div className="flex items-center gap-4">
              {(user.role?.toLowerCase() === 'partner' || user.role?.toLowerCase() === 'admin') && (
                <Link 
                  href={user.role?.toLowerCase() === 'admin' ? "/admin/dashboard" : "/business/dashboard"}
                  className="hidden md:flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg transition-all border border-primary/20"
                >
                  <span className="material-symbols-outlined text-sm">dashboard</span>
                  <span className="text-sm font-bold">Trang quản lý</span>
                </Link>
              )}

              <NotificationBell />

              {/* Avatar Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button 
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none"
                >
                  <div className="hidden sm:flex flex-col items-end">
                    <span className="text-xs font-bold text-slate-900">{user.fullName || user.email}</span>
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">{roleLabel(user.role)}</span>
                  </div>
                  <UserAvatar name={user.fullName || user.email} src={user.avatar} className="h-9 w-9 rounded-lg text-sm" />
                </button>

                {isDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl bg-white shadow-2xl ring-1 ring-black/5 py-2 z-[100] animate-in fade-in zoom-in duration-100">
                    <div className="px-4 py-3 border-b border-slate-100 sm:hidden">
                      <p className="text-sm font-bold text-slate-900 truncate">{user.fullName || user.email}</p>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider">{roleLabel(user.role)}</p>
                    </div>

                    <Link 
                      href="/profile"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <span className="material-symbols-outlined text-lg opacity-70">person</span>
                      <span>Hồ sơ</span>
                    </Link>

                    <Link 
                      href="/my-bookings"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <span className="material-symbols-outlined text-lg opacity-70">calendar_month</span>
                      <span>Đơn đặt phòng của tôi</span>
                    </Link>

                    <Link 
                      href="/profile?tab=favorites"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <span className="material-symbols-outlined text-lg opacity-70">favorite</span>
                      <span>Phòng đã lưu</span>
                    </Link>

                    <div className="my-1 border-t border-slate-100"></div>

                    <button 
                      onClick={() => {
                        setIsDropdownOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <span className="material-symbols-outlined text-lg opacity-70">logout</span>
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:flex px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-all"
              >
                Đăng nhập
              </Link>
              <Link
                href="/login?mode=register"
                className="flex px-6 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded-lg shadow-lg shadow-primary/20 transition-all"
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </div>

      {isMenuOpen && (
        <nav id="mobile-nav" aria-label="Menu chính" className="lg:hidden border-t border-slate-200 bg-white px-6 py-3">
          <ul className="flex flex-col">
            {navLinks.map(link => (
              <li key={link.name}>
                <Link
                  href={link.href}
                  onClick={() => setIsMenuOpen(false)}
                  className={`block rounded-lg px-3 py-3 text-sm font-semibold ${pathname === link.href ? "bg-primary/10 text-primary" : "text-slate-700 hover:bg-slate-50"}`}
                >
                  {link.name}
                </Link>
              </li>
            ))}
            {user && (user.role?.toLowerCase() === "partner" || user.role?.toLowerCase() === "admin") && (
              <li>
                <Link
                  href={user.role?.toLowerCase() === "admin" ? "/admin/dashboard" : "/business/dashboard"}
                  onClick={() => setIsMenuOpen(false)}
                  className="block rounded-lg px-3 py-3 text-sm font-semibold text-primary hover:bg-primary/5"
                >
                  Trang quản lý
                </Link>
              </li>
            )}
            {!user && (
              <li>
                <Link href="/login" onClick={() => setIsMenuOpen(false)} className="block rounded-lg px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  Đăng nhập
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
