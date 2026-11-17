"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NotificationService } from "@/services/notification.service";
import { openConversation } from "@/lib/chat-events";
import { formatRelative } from "@/lib/format";
import type { AppNotification } from "@/types/api";

const TYPE_ICON: Record<string, string> = {
  booking: "event_available",
  inbox: "chat",
  payout: "payments",
  room: "bed",
  review: "star",
  system: "info",
};

const POLL_MS = 30_000;

/** Chuông thông báo trong app: số chưa đọc, danh sách mới nhất, bấm để mở đúng trang. */
export function NotificationBell({ align = "right" }: { align?: "left" | "right" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await NotificationService.list(15);
      setUnread(data.unread);
      setItems(data.items);
    } catch {
      // Mất mạng / hết phiên: giữ nguyên, lần sau thử lại
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openItem = async (n: AppNotification) => {
    setOpen(false);
    if (!n.isRead) {
      setItems(list => list?.map(x => (x.id === n.id ? { ...x, isRead: true } : x)) ?? null);
      setUnread(u => Math.max(0, u - 1));
      NotificationService.markRead(n.id).catch(() => {});
    }
    if (!n.link) return;
    if (n.link.startsWith("chat:")) {
      const id = Number(n.link.slice(5));
      if (id) openConversation(id);
      return;
    }
    router.push(n.link);
  };

  const readAll = async () => {
    setItems(list => list?.map(x => ({ ...x, isRead: true })) ?? null);
    setUnread(0);
    await NotificationService.markAllRead().catch(() => {});
  };

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => {
          setOpen(o => !o);
          if (!open) void refresh();
        }}
        aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        aria-expanded={open}
        className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg relative"
      >
        <span className="material-symbols-outlined">notifications</span>
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center border-2 border-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute ${align === "right" ? "right-0" : "left-0"} mt-2 w-[min(92vw,380px)] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[60]`}
          role="dialog"
          aria-label="Thông báo"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <p className="font-black text-slate-900">Thông báo</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-xs font-bold text-primary hover:underline">
                Đánh dấu đã đọc hết
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {items === null ? (
              <p className="p-6 text-center text-sm text-slate-400">Đang tải...</p>
            ) : items.length === 0 ? (
              <div className="p-8 text-center">
                <span className="material-symbols-outlined text-4xl text-slate-200">notifications_off</span>
                <p className="text-sm text-slate-500 mt-2">Chưa có thông báo nào.</p>
              </div>
            ) : (
              items.map(n => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => openItem(n)}
                  className={`w-full text-left flex gap-3 px-4 py-3 border-b border-slate-50 last:border-0 hover:bg-slate-50 ${n.isRead ? "" : "bg-primary/5"}`}
                >
                  <span className={`material-symbols-outlined mt-0.5 ${n.isRead ? "text-slate-300" : "text-primary"}`}>
                    {TYPE_ICON[n.type ?? "system"] ?? "info"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.isRead ? "font-semibold text-slate-600" : "font-black text-slate-900"}`}>{n.title}</span>
                    {n.content && <span className="block text-xs text-slate-500 line-clamp-2 mt-0.5">{n.content}</span>}
                    <span className="block text-[11px] text-slate-400 mt-1">{formatRelative(n.createdAt)}</span>
                  </span>
                  {!n.isRead && <span className="mt-2 h-2 w-2 rounded-full bg-primary shrink-0" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
