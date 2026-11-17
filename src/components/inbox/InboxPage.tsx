"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { formatDateTime } from "@/lib/format";
import { InboxService } from "@/services/inbox.service";
import { ApiError } from "@/lib/api-client";
import type { InboxQuestion } from "@/types/api";

type Filter = "open" | "answered" | "all";
const FILTER_LABEL: Record<Filter, string> = { open: "Chờ bạn trả lời", answered: "Đã trả lời", all: "Tất cả" };
const REFRESH_MS = 15000;

/**
 * Hòm thư (SRS 2e) — dùng chung cho Đối tác và Admin. Mỗi mục là một cuộc trò chuyện với khách:
 * trả lời bao nhiêu lần cũng được, khách thấy ngay trong khung chat và nhận email.
 */
export function InboxPage(props: { title: string; subtitle: string }) {
  return (
    <Suspense fallback={null}>
      <InboxPageInner {...props} />
    </Suspense>
  );
}

function InboxPageInner({ title, subtitle }: { title: string; subtitle: string }) {
  // ?c=<id>: mở từ thông báo — hiện tất cả và cuộn tới cuộc trò chuyện đó
  const focusId = Number(useSearchParams().get("c")) || null;
  const [filter, setFilter] = useState<Filter>(focusId ? "all" : "open");
  const [items, setItems] = useState<InboxQuestion[] | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [sendingId, setSendingId] = useState<number | null>(null);

  const load = useCallback(async (f: Filter) => {
    try {
      setItems(await InboxService.list(f));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được hòm thư");
      setItems([]);
    }
  }, []);

  // Tự làm mới để thấy tin khách vừa nhắn (không xoá nội dung đang soạn)
  useEffect(() => {
    load(filter);
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(filter); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [filter, load]);

  useEffect(() => {
    if (!focusId || !items?.some(q => q.id === focusId)) return;
    document.getElementById(`conv-${focusId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focusId, items]);

  const reply = async (q: InboxQuestion) => {
    const text = drafts[q.id]?.trim();
    if (!text) return;
    setSendingId(q.id);
    try {
      await InboxService.send(q.id, text);
      toast.success("Đã gửi — khách thấy ngay trong khung chat và nhận email");
      setDrafts(d => ({ ...d, [q.id]: "" }));
      await load(filter);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không gửi được tin nhắn");
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{title}</h1>
          <p className="text-slate-500 mt-1">{subtitle}</p>
        </div>
        <div className="flex p-1 bg-slate-100 rounded-lg" role="group" aria-label="Lọc cuộc trò chuyện">
          {(Object.keys(FILTER_LABEL) as Filter[]).map(f => (
            <button
              key={f}
              onClick={() => { setItems(null); setFilter(f); }}
              aria-pressed={filter === f}
              className={`px-4 py-1.5 rounded-md text-xs font-bold ${filter === f ? "bg-white text-primary shadow-sm" : "text-slate-500"}`}
            >
              {FILTER_LABEL[f]}
            </button>
          ))}
        </div>
      </div>

      {items === null ? (
        <div className="flex justify-center py-20">
          <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-dashed border-slate-200 text-center text-slate-500">
          Không có cuộc trò chuyện nào.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map(q => (
            <div key={q.id} id={`conv-${q.id}`}
              className={`bg-white p-5 rounded-2xl border shadow-sm ${q.id === focusId ? "border-primary ring-2 ring-primary/20" : "border-slate-200"}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-3">
                <span className="font-bold text-slate-900">{q.customerName}</span>
                {q.roomName && <span>· {q.roomName}</span>}
                <span className={`px-2 py-0.5 rounded-full font-bold ${q.source === "chatbot" ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"}`}>
                  {q.source === "chatbot" ? "Từ trợ lý AI" : "Hỏi trực tiếp"}
                </span>
                {q.status === "open"
                  ? <span className="px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-700">Chờ bạn trả lời</span>
                  : <span className="px-2 py-0.5 rounded-full font-bold bg-green-50 text-green-700">Đã trả lời</span>}
              </div>

              <div className="space-y-2 mb-3">
                {q.messages.map(m => (
                  <div key={m.id} className={`flex ${m.sender === "customer" ? "justify-start" : "justify-end"}`}>
                    <div className="max-w-[80%]">
                      <div className={`px-3.5 py-2 rounded-2xl text-sm whitespace-pre-line ${
                        m.sender === "customer" ? "bg-slate-100 text-slate-800 rounded-bl-md" : "bg-primary text-white rounded-br-md"
                      }`}>
                        {m.content}
                      </div>
                      <p className={`text-[10px] text-slate-400 mt-0.5 ${m.sender === "customer" ? "ml-1" : "text-right mr-1"}`}>
                        {m.sender === "customer" ? q.customerName : m.sender === "support" ? "Hỗ trợ" : "Bạn"} ·{" "}
                        {formatDateTime(m.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={e => { e.preventDefault(); reply(q); }} className="flex flex-col sm:flex-row gap-2">
                <textarea
                  value={drafts[q.id] ?? ""}
                  onChange={e => setDrafts(d => ({ ...d, [q.id]: e.target.value }))}
                  maxLength={2000}
                  rows={2}
                  placeholder="Nhắn cho khách — hiện ngay trong khung chat của khách và gửi email"
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingId === q.id || !drafts[q.id]?.trim()}
                  className="px-5 py-2 rounded-xl bg-primary text-white text-sm font-bold disabled:opacity-40 self-end sm:self-auto"
                >
                  {sendingId === q.id ? "Đang gửi..." : "Gửi"}
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
