"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChatService } from "@/services/chat.service";
import type { ChatReply, ChatTurn } from "@/types/api";

interface ChatMessage extends ChatTurn {
  rooms?: ChatReply["rooms"];
  forwarded?: boolean;
  needsLogin?: boolean;
  fallback?: boolean;
}

// Lịch sử chỉ giữ trong phiên làm việc hiện tại: còn sau khi tải lại trang, mất khi đóng tab (SRS 3d)
const STORAGE_KEY = "staymaster.chat.v1";
const GREETING: ChatMessage = {
  role: "assistant",
  content: "Xin chào! Mình là trợ lý StayMaster. Bạn muốn tìm phòng ở đâu, hay cần hỏi gì về đặt phòng?",
};

function loadHistory(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [GREETING];
  } catch {
    return [GREETING];
  }
}

function saveHistory(messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    // Trình duyệt chặn sessionStorage: vẫn chat được, chỉ không giữ lịch sử
  }
}

export function ChatWidget() {
  const pathname = usePathname();
  const roomId = Number(/^\/rooms\/(\d+)/.exec(pathname ?? "")?.[1]) || undefined;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const update = (next: ChatMessage[]) => {
    setMessages(next);
    saveHistory(next);
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));
  };

  const toggle = () => {
    if (!open && messages.length === 0) update(loadHistory());
    setOpen(v => !v);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    const history = [...messages, { role: "user" as const, content: text }];
    update(history);
    setInput("");
    setSending(true);
    try {
      const turns: ChatTurn[] = history
        .filter(m => m !== GREETING && m.content !== GREETING.content)
        .map(({ role, content }) => ({ role, content }));
      const reply = await ChatService.send(turns, roomId);
      update([...history, {
        role: "assistant",
        content: reply.reply,
        rooms: reply.rooms,
        forwarded: reply.forwarded,
        needsLogin: reply.needsLogin,
        fallback: reply.fallback,
      }]);
    } catch {
      update([...history, {
        role: "assistant",
        content: "Không kết nối được tới trợ lý. Vui lòng thử lại sau ít phút.",
        fallback: true,
      }]);
    } finally {
      setSending(false);
    }
  };

  const reset = () => update([GREETING]);

  return (
    <>
      {open && (
        <div
          className="fixed z-50 bottom-24 right-4 left-4 sm:left-auto sm:w-[380px] h-[70vh] sm:h-[540px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          role="dialog"
          aria-label="Trợ lý StayMaster"
        >
          <div className="flex items-center justify-between px-4 py-3 bg-primary text-white">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined">support_agent</span>
              <div>
                <p className="font-bold text-sm leading-tight">Trợ lý StayMaster</p>
                <p className="text-[11px] text-white/80 leading-tight">Trả lời tự động bằng AI</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={reset} className="p-1.5 rounded-lg hover:bg-white/15" title="Bắt đầu lại">
                <span className="material-symbols-outlined text-lg">restart_alt</span>
              </button>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/15" title="Đóng">
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[85%] space-y-2">
                  <div
                    className={`px-3.5 py-2.5 rounded-2xl text-sm whitespace-pre-line ${
                      m.role === "user"
                        ? "bg-primary text-white rounded-br-md"
                        : m.fallback
                          ? "bg-amber-50 text-amber-900 border border-amber-200 rounded-bl-md"
                          : "bg-white text-slate-800 border border-slate-200 rounded-bl-md"
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.rooms && m.rooms.length > 0 && (
                    <div className="space-y-1.5">
                      {m.rooms.map(r => (
                        <Link
                          key={r.id}
                          href={`/rooms/${r.id}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl hover:border-primary text-xs"
                        >
                          <span className="min-w-0">
                            <span className="block font-bold text-slate-900 truncate">{r.name}</span>
                            <span className="text-slate-500">{r.city}</span>
                          </span>
                          <span className="text-right shrink-0">
                            <span className="block font-bold text-primary">{r.price.toLocaleString("vi-VN")}đ</span>
                            {r.rating ? <span className="text-slate-500">★ {r.rating}</span> : null}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                  {m.forwarded && (
                    <p className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <span className="material-symbols-outlined text-sm">forward_to_inbox</span>
                      Đã chuyển câu hỏi, câu trả lời sẽ gửi qua email
                    </p>
                  )}
                  {m.needsLogin && (
                    <Link href="/login" className="inline-block text-[11px] font-bold text-primary hover:underline">
                      Đăng nhập để gửi câu hỏi →
                    </Link>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm text-slate-500 animate-pulse">
                  Đang trả lời…
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={e => { e.preventDefault(); send(); }}
            className="p-3 border-t border-slate-200 flex gap-2 bg-white"
          >
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              maxLength={1000}
              placeholder={roomId ? "Hỏi về phòng này..." : "Ví dụ: phòng ở Đà Nẵng dưới 1 triệu"}
              className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              aria-label="Tin nhắn"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-3 rounded-xl bg-primary text-white disabled:opacity-40"
              aria-label="Gửi"
            >
              <span className="material-symbols-outlined">send</span>
            </button>
          </form>
        </div>
      )}

      <button
        onClick={toggle}
        className="fixed z-50 bottom-6 right-6 h-14 w-14 rounded-full bg-primary text-white shadow-2xl shadow-primary/30 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
        aria-label={open ? "Đóng trợ lý" : "Mở trợ lý StayMaster"}
        aria-expanded={open}
      >
        <span className="material-symbols-outlined text-2xl">{open ? "close" : "chat"}</span>
      </button>
    </>
  );
}
