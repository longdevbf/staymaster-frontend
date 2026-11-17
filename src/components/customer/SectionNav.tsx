"use client";

/**
 * Thanh mục dính đầu trang (Tổng quan · Tiện nghi · Đánh giá · ...): bấm để nhảy tới mục,
 * mục đang xem được tô đậm. Các mục cần có id và `scroll-mt-32` để không bị thanh này che.
 */
import { useEffect, useState } from "react";

export type SectionNavItem = { id: string; label: string };

export function SectionNav({ items, className = "" }: { items: readonly SectionNavItem[]; className?: string }) {
  const [active, setActive] = useState(items[0]?.id ?? "");

  useEffect(() => {
    const els = items.map(i => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      // vùng "đang xem": ngay dưới header + thanh mục, tới khoảng giữa màn hình
      { rootMargin: "-130px 0px -55% 0px" },
    );
    els.forEach(e => observer.observe(e));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav aria-label="Các mục trên trang" className={`sticky top-16 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 bg-white/95 backdrop-blur border-b border-slate-200 ${className}`}>
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {items.map(item => (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={() => setActive(item.id)}
            aria-current={active === item.id ? "true" : undefined}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-bold transition-colors ${
              active === item.id ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
