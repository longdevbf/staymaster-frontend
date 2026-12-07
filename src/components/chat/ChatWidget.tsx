"use client";

import { formatVnd } from "@/lib/format";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChatService } from "@/services/chat.service";
import { InboxService } from "@/services/inbox.service";
import { useAuth } from "@/hooks/useAuth";
import { OPEN_CONVERSATION_EVENT } from "@/lib/chat-events";
import type { ChatReply, ChatTurn, InboxQuestion } from "@/types/api";

interface ChatMessage extends ChatTurn {
  rooms?: ChatReply["rooms"];
  forwarded?: boolean;
  needsLogin?: boolean;
  fallback?: boolean;
}

/** "ai" = trợ lý AI; "thread" = nhắn với chủ nhà/hỗ trợ; "list" = danh sách cuộc trò chuyện của khách */
type Mode = { kind: "ai" } | { kind: "thread"; id: number } | { kind: "list" };

// Lịch sử chỉ giữ trong phiên làm việc hiện tại: còn sau khi tải lại trang, mất khi đóng tab (SRS 3d)
const STORAGE_KEY = "staymaster.chat.v1";
const MODE_KEY = "staymaster.chat.mode.v1";
// Lần cuối khách xem tin của chủ nhà, để hiện chấm đỏ khi có tin mới
const SEEN_KEY = "staymaster.chat.seen.v1";
const THREAD_POLL_MS = 5000;
const BADGE_POLL_MS = 30000;

const GREETING: ChatMessage = {
  role: "assistant",
  content: "Xin chào! Mình là trợ lý StayMaster. Bạn muốn tìm phòng ở đâu, hay cần hỏi gì về đặt phòng?",
};

function read<T>(store: "session" | "local", key: string, fallback: T): T {
  try {
    const raw = (store === "session" ? sessionStorage : localStorage).getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(store: "session" | "local", key: string, value: unknown) {
  try {
    (store === "session" ? sessionStorage : localStorage).setItem(key, JSON.stringify(value));
  } catch {
    // Trình duyệt chặn storage: vẫn chat được, chỉ không giữ lịch sử
  }
}

const hasNewReply = (list: InboxQuestion[], seenAt: number) =>
  list.some(q => q.status === "answered" && q.lastMessageAt && new Date(q.lastMessageAt).getTime() > seenAt);

export function ChatWidget() {
  const pathname = usePathname();
  const roomId = Number(/^\/rooms\/(\d+)/.exec(pathname ?? "")?.[1]) || undefined;
  const { isLoggedIn } = useAuth();

  const [open, setOpen] = useState(false);
  const [mode, setModeState] = useState<Mode>({ kind: "ai" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversation, setConversation] = useState<InboxQuestion | null>(null);
  const [conversations, setConversations] = useState<InboxQuestion[]>([]);
  const [unread, setUnread] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const scrollToEnd = () =>
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    write("session", MODE_KEY, next);
    if (next.kind !== "thread") setConversation(null);
  }, []);

  const updateAi = (next: ChatMessage[]) => {
    setMessages(next);
    write("session", STORAGE_KEY, next.slice(-30));
    scrollToEnd();
  };

  const openWidget = useCallback((initial?: Mode) => {
    setMessages(prev => {
      if (prev.length > 0) return prev;
      const saved = read<ChatMessage[]>("session", STORAGE_KEY, []);
      return saved.length > 0 ? saved : [GREETING];
    });
    setMode(initial ?? read<Mode>("session", MODE_KEY, { kind: "ai" }));
    setOpen(true);
  }, [setMode]);

  const toggle = () => (open ? setOpen(false) : openWidget());

  // Trang khác (vd. "Hỏi chủ nhà" ở trang phòng) mở thẳng một cuộc trò chuyện
  useEffect(() => {
    const onOpen = (e: Event) => openWidget({ kind: "thread", id: (e as CustomEvent<number>).detail });
    window.addEventListener(OPEN_CONVERSATION_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CONVERSATION_EVENT, onOpen);
  }, [openWidget]);

  // Đang mở một cuộc trò chuyện: tải lại vài giây một lần để thấy tin chủ nhà vừa gửi
  const threadId = open && mode.kind === "thread" ? mode.id : null;
  useEffect(() => {
    if (threadId === null) return;
    let stopped = false;
    const load = () =>
      InboxService.get(threadId)
        .then(c => {
          if (stopped) return;
          setConversation(prev => {
            if (!prev || prev.messages.length !== c.messages.length) scrollToEnd();
            return c;
          });
          write("local", SEEN_KEY, Date.now());
          setUnread(false);
        })
        .catch(() => { /* mất mạng tạm thời: thử lại ở lượt sau */ });
    load();
    const timer = setInterval(load, THREAD_POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [threadId]);

  // Danh sách cuộc trò chuyện: khi mở chế độ "list", và định kỳ để hiện chấm đỏ khi đóng khung chat
  const listOpen = open && mode.kind === "list";
  useEffect(() => {
    if (!isLoggedIn) return;
    let stopped = false;
    const load = () =>
      InboxService.mine()
        .then(list => {
          if (stopped) return;
          setConversations(list);
          setUnread(hasNewReply(list, read<number>("local", SEEN_KEY, 0)));
        })
        .catch(() => {});
    load();
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, BADGE_POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [isLoggedIn, listOpen]);

  const sendToAi = async (text: string) => {
    const history = [...messages, { role: "user" as const, content: text }];
    updateAi(history);
    try {
      const turns: ChatTurn[] = history
        .filter(m => m.content !== GREETING.content)
        .map(({ role, content }) => ({ role, content }));
      const reply = await ChatService.send(turns, roomId);
      updateAi([...history, {
        role: "assistant",
        content: reply.reply,
        rooms: reply.rooms,
        forwarded: reply.forwarded,
        needsLogin: reply.needsLogin,
        fallback: reply.fallback,
      }]);
      // Câu hỏi đã chuyển cho chủ nhà/hỗ trợ: chuyển hội thoại sang nhắn trực tiếp với họ
      if (reply.forwarded && reply.conversationId) setMode({ kind: "thread", id: reply.conversationId });
    } catch {
      updateAi([...history, { role: "assistant", content: "Không kết nối được tới trợ lý. Vui lòng thử lại sau ít phút.", fallback: true }]);
    }
  };

  const sendToThread = async (id: number, text: string) => {
    try {
      const m = await InboxService.send(id, text);
      setConversation(prev => (prev ? { ...prev, status: "open", messages: [...prev.messages, m] } : prev));
      scrollToEnd();
    } catch {
      setInput(text); // giữ lại để gửi lại
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setSending(true);
    try {
      if (mode.kind === "thread") await sendToThread(mode.id, text);
      else await sendToAi(text);
    } finally {
      setSending(false);
    }
  };

  const otherSide = conversation?.target === "admin" ? "Hỗ trợ StayMaster" : "Chủ nhà";
  /** Dạng viết giữa câu ("đang chờ chủ nhà…"), giữ hoa tên StayMaster */
  const otherSideInline = conversation?.target === "admin" ? "bộ phận hỗ trợ StayMaster" : "chủ nhà";
  const title = mode.kind === "thread"
    ? (conversation ? `${otherSide}${conversation.target === "partner" && conversation.hostName ? ` · ${conversation.hostName}` : ""}` : "Đang mở cuộc trò chuyện…")
    : mode.kind === "list" ? "Tin nhắn của bạn" : "Trợ lý StayMaster";
  const subtitle = mode.kind === "thread"
    ? (conversation?.roomName ? `Về ${conversation.roomName}` : "Trả lời ngay tại đây")
    : mode.kind === "list" ? "Cuộc trò chuyện với chủ nhà và hỗ trợ" : "Trả lời tự động bằng AI";

  return (
    <>
      {open && (
        <div
          className="fixed z-50 bottom-[calc(6rem+var(--bottom-bar))] right-4 left-4 sm:left-auto sm:w-[380px] h-[70vh] sm:h-[560px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          role="dialog"
          aria-label={title}
        >
          <div className={`flex items-center justify-between px-4 py-3 text-white ${mode.kind === "thread" ? "bg-emerald-600" : "bg-primary"}`}>
            <div className="flex items-center gap-2 min-w-0">
              {mode.kind !== "ai" && (
                <button onClick={() => setMode({ kind: "ai" })} className="p-1 rounded-lg hover:bg-white/15" title="Về trợ lý AI">
                  <span className="material-symbols-outlined text-lg">arrow_back</span>
                </button>
              )}
              <span className="material-symbols-outlined">{mode.kind === "thread" ? "person" : mode.kind === "list" ? "forum" : "support_agent"}</span>
              <div className="min-w-0">
                <p className="font-bold text-sm leading-tight truncate">{title}</p>
                <p className="text-[11px] text-white/80 leading-tight truncate">{subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isLoggedIn && mode.kind !== "list" && (
                <button onClick={() => setMode({ kind: "list" })} className="relative p-1.5 rounded-lg hover:bg-white/15" title="Tin nhắn với chủ nhà">
                  <span className="material-symbols-outlined text-lg">forum</span>
                  {unread && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-400" />}
                </button>
              )}
              {mode.kind === "ai" && (
                <button onClick={() => updateAi([GREETING])} className="p-1.5 rounded-lg hover:bg-white/15" title="Bắt đầu lại">
                  <span className="material-symbols-outlined text-lg">restart_alt</span>
                </button>
              )}
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/15" title="Đóng">
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50" aria-live="polite">
            {mode.kind === "ai" && messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[85%] space-y-2">
                  <div className={`px-3.5 py-2.5 rounded-2xl text-sm whitespace-pre-line ${
                    m.role === "user"
                      ? "bg-primary text-white rounded-br-md"
                      : m.fallback
                        ? "bg-amber-50 text-amber-900 border border-amber-200 rounded-bl-md"
                        : "bg-white text-slate-800 border border-slate-200 rounded-bl-md"
                  }`}>
                    {m.content}
                  </div>
                  {m.rooms && m.rooms.length > 0 && (
                    <div className="space-y-1.5">
                      {m.rooms.map(r => (
                        <Link key={r.id} href={`/rooms/${r.id}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl hover:border-primary text-xs">
                          <span className="min-w-0">
                            <span className="block font-bold text-slate-900 truncate">{r.name}</span>
                            <span className="text-slate-500">{r.city}</span>
                          </span>
                          <span className="text-right shrink-0">
                            <span className="block font-bold text-primary">{formatVnd(r.price)}</span>
                            {r.rating ? <span className="text-slate-500">★ {r.rating}</span> : null}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                  {m.needsLogin && (
                    <Link href="/login" className="inline-block text-[11px] font-bold text-primary hover:underline">
                      Đăng nhập để nhắn với chủ nhà →
                    </Link>
                  )}
                </div>
              </div>
            ))}

            {mode.kind === "thread" && (
              conversation === null ? (
                <p className="text-sm text-slate-500 text-center py-8">Đang tải cuộc trò chuyện…</p>
              ) : (
                <>
                  <p className="text-[11px] text-center text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    {conversation.source === "chatbot" ? "Trợ lý AI đã chuyển câu hỏi của bạn. " : ""}
                    Bạn đang nhắn trực tiếp với {otherSideInline}. Câu trả lời hiện ở đây, bạn nhận thông báo khi có tin mới.
                  </p>
                  {conversation.messages.map(m => (
                    <div key={m.id} className={`flex ${m.sender === "customer" ? "justify-end" : "justify-start"}`}>
                      <div className="max-w-[85%]">
                        {m.sender !== "customer" && (
                          <p className="text-[10px] font-bold text-emerald-700 mb-0.5 ml-1">{m.sender === "support" ? "Hỗ trợ StayMaster" : "Chủ nhà"}</p>
                        )}
                        <div className={`px-3.5 py-2.5 rounded-2xl text-sm whitespace-pre-line ${
                          m.sender === "customer" ? "bg-primary text-white rounded-br-md" : "bg-white text-slate-800 border border-emerald-200 rounded-bl-md"
                        }`}>
                          {m.content}
                        </div>
                        <p className={`text-[10px] text-slate-400 mt-0.5 ${m.sender === "customer" ? "text-right mr-1" : "ml-1"}`}>
                          {new Date(m.createdAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  ))}
                  {conversation.status === "open" && (
                    <p className="text-[11px] text-center text-slate-400">Đang chờ {otherSideInline} trả lời…</p>
                  )}
                </>
              )
            )}

            {mode.kind === "list" && (
              conversations.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">Bạn chưa có cuộc trò chuyện nào với chủ nhà.</p>
              ) : (
                conversations.map(c => {
                  const last = c.messages[c.messages.length - 1];
                  return (
                    <button key={c.id} onClick={() => setMode({ kind: "thread", id: c.id })}
                      className="w-full text-left p-3 bg-white border border-slate-200 rounded-xl hover:border-emerald-400">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900 truncate">{c.target === "admin" ? "Hỗ trợ StayMaster" : c.hostName ?? "Chủ nhà"}</span>
                        {c.status === "answered"
                          ? <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">Đã trả lời</span>
                          : <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">Đang chờ</span>}
                      </div>
                      {c.roomName && <p className="text-[11px] text-slate-500 truncate">{c.roomName}</p>}
                      <p className="text-xs text-slate-600 truncate mt-1">{last?.content ?? c.question}</p>
                    </button>
                  );
                })
              )
            )}

            {sending && mode.kind === "ai" && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm text-slate-500 animate-pulse">Đang trả lời…</div>
              </div>
            )}
          </div>

          {mode.kind !== "list" && (
            <form onSubmit={e => { e.preventDefault(); send(); }} className="p-3 border-t border-slate-200 flex gap-2 bg-white">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                maxLength={mode.kind === "thread" ? 2000 : 1000}
                placeholder={mode.kind === "thread" ? `Nhắn cho ${otherSideInline}...` : roomId ? "Hỏi về phòng này..." : "Ví dụ: phòng ở Đà Nẵng dưới 1 triệu"}
                className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                aria-label="Tin nhắn"
              />
              <button type="submit" disabled={sending || !input.trim()}
                className={`px-3 rounded-xl text-white disabled:opacity-40 ${mode.kind === "thread" ? "bg-emerald-600" : "bg-primary"}`} aria-label="Gửi">
                <span className="material-symbols-outlined">send</span>
              </button>
            </form>
          )}
        </div>
      )}

      <button
        onClick={toggle}
        className="fixed z-50 bottom-[calc(1.5rem+var(--bottom-bar))] right-6 h-14 w-14 rounded-full bg-primary text-white shadow-2xl shadow-primary/30 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
        aria-label={open ? "Đóng trợ lý" : "Mở trợ lý StayMaster"}
        aria-expanded={open}
      >
        <span className="material-symbols-outlined text-2xl">{open ? "close" : "chat"}</span>
        {!open && unread && <span className="absolute top-1 right-1 h-3.5 w-3.5 rounded-full bg-red-500 border-2 border-white" aria-label="Có tin nhắn mới" />}
      </button>
    </>
  );
}
