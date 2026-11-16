"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { InboxService } from "@/services/inbox.service";
import { ApiError } from "@/lib/api-client";
import type { InboxQuestion } from "@/types/api";

type Filter = "open" | "answered" | "all";
const FILTER_LABEL: Record<Filter, string> = { open: "Chưa trả lời", answered: "Đã trả lời", all: "Tất cả" };

/** Hòm thư câu hỏi của khách (SRS 2e) — dùng chung cho Đối tác và Admin. */
export function InboxPage({ title, subtitle }: { title: string; subtitle: string }) {
  const [filter, setFilter] = useState<Filter>("open");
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

  useEffect(() => {
    load(filter);
  }, [filter, load]);

  const answer = async (q: InboxQuestion) => {
    const text = drafts[q.id]?.trim();
    if (!text) return;
    setSendingId(q.id);
    try {
      const res = await InboxService.answer(q.id, text);
      toast.success(res.message);
      setDrafts(d => ({ ...d, [q.id]: "" }));
      await load(filter);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không gửi được câu trả lời");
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
        <div className="flex p-1 bg-slate-100 rounded-lg" role="group" aria-label="Lọc câu hỏi">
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
          Không có câu hỏi nào.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map(q => (
            <div key={q.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="font-bold text-slate-900">{q.customerName}</span>
                {q.roomName && <span>· {q.roomName}</span>}
                <span>· {new Date(q.createdAt).toLocaleString("vi-VN")}</span>
                <span className={`px-2 py-0.5 rounded-full font-bold ${q.source === "chatbot" ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"}`}>
                  {q.source === "chatbot" ? "Từ trợ lý AI" : "Hỏi trực tiếp"}
                </span>
                {q.status === "answered" && <span className="px-2 py-0.5 rounded-full font-bold bg-green-50 text-green-700">Đã trả lời</span>}
              </div>
              <p className="text-slate-800 whitespace-pre-line">{q.question}</p>

              {q.status === "answered" ? (
                <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Câu trả lời</p>
                  <p className="text-sm text-slate-700 whitespace-pre-line">{q.answer}</p>
                </div>
              ) : (
                <form onSubmit={e => { e.preventDefault(); answer(q); }} className="mt-3 flex flex-col sm:flex-row gap-2">
                  <textarea
                    value={drafts[q.id] ?? ""}
                    onChange={e => setDrafts(d => ({ ...d, [q.id]: e.target.value }))}
                    maxLength={4000}
                    rows={2}
                    placeholder="Nhập câu trả lời — sẽ gửi cho khách qua email"
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingId === q.id || !drafts[q.id]?.trim()}
                    className="px-5 py-2 rounded-xl bg-primary text-white text-sm font-bold disabled:opacity-40 self-end sm:self-auto"
                  >
                    {sendingId === q.id ? "Đang gửi..." : "Trả lời"}
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
