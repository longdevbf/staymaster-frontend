"use client";
/* eslint-disable @next/next/no-img-element -- ảnh lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { formatDate, formatRelative } from "@/lib/format";
import { getImageUrl } from "@/lib/image-utils";
import { StarRating } from "@/components/ui/StarRating";
import { ReviewService } from "@/services/review.service";
import type { Review } from "@/types/api";

const MAX_REPLY = 1000;
type Filter = "all" | "unanswered";

export default function PartnerReviewsPage() {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [stars, setStars] = useState(0);
  const [roomId, setRoomId] = useState(0);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [editing, setEditing] = useState<Record<number, boolean>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setReviews((await ReviewService.getPartnerReviews()) ?? []);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được đánh giá");
      setReviews(prev => prev ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const all = reviews ?? [];
  const visible = all.filter(r => !r.isHidden);
  const average = visible.length ? visible.reduce((s, r) => s + r.stars, 0) / visible.length : 0;
  const unanswered = visible.filter(r => !r.reply?.trim()).length;
  const distribution = [5, 4, 3, 2, 1].map(n => ({ n, count: visible.filter(r => r.stars === n).length }));
  const rooms = Array.from(new Map(all.map(r => [r.roomId, r.roomName])).entries()).sort((a, b) => a[1].localeCompare(b[1], "vi"));

  const shown = all
    .filter(r => filter === "all" || (!r.isHidden && !r.reply?.trim()))
    .filter(r => !stars || r.stars === stars)
    .filter(r => !roomId || r.roomId === roomId)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || b.id - a.id);

  const startEdit = (r: Review) => {
    setDrafts(d => ({ ...d, [r.id]: r.reply ?? "" }));
    setEditing(e => ({ ...e, [r.id]: true }));
  };

  const cancelEdit = (r: Review) => {
    setEditing(e => ({ ...e, [r.id]: false }));
    setDrafts(d => ({ ...d, [r.id]: "" }));
  };

  const save = async (r: Review) => {
    const text = (drafts[r.id] ?? "").trim();
    if (!text) return void toast.error("Viết nội dung trả lời trước khi lưu");
    setSavingId(r.id);
    try {
      const updated = await ReviewService.reply(r.id, text);
      setReviews(list => (list ?? []).map(x => (x.id === r.id ? { ...x, ...updated, reply: updated?.reply ?? text, replyAt: updated?.replyAt ?? new Date().toISOString() } : x)));
      setEditing(e => ({ ...e, [r.id]: false }));
      setDrafts(d => ({ ...d, [r.id]: "" }));
      toast.success(r.reply ? "Đã cập nhật câu trả lời" : "Đã gửi câu trả lời. Khách và mọi người xem phòng đều thấy.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không lưu được câu trả lời");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Đánh giá của khách</h1>
        <p className="text-slate-500 mt-1">Đọc nhận xét và trả lời công khai. Câu trả lời hiện ngay dưới đánh giá trên trang phòng.</p>
      </div>

      {reviews === null ? (
        <div className="flex justify-center py-24">
          <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] gap-6 lg:items-center">
            <div className="flex items-center gap-4">
              <p className="text-5xl font-black text-slate-900 tabular-nums">{visible.length ? average.toFixed(1) : "—"}</p>
              <div>
                <StarRating value={Math.round(average * 2) / 2} size="text-xl" />
                <p className="text-sm text-slate-500 mt-0.5">{visible.length} đánh giá đang hiển thị</p>
              </div>
            </div>
            <div className="space-y-1.5 min-w-0">
              {distribution.map(({ n, count }) => (
                <button
                  key={n}
                  onClick={() => setStars(stars === n ? 0 : n)}
                  className={`w-full flex items-center gap-2 text-xs rounded-lg px-1 py-0.5 ${stars === n ? "bg-amber-50" : "hover:bg-slate-50"}`}
                  title={`Lọc ${n} sao`}
                >
                  <span className="w-10 text-left font-bold text-slate-600">{n} sao</span>
                  <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <span className="block h-full bg-amber-400 rounded-full" style={{ width: `${visible.length ? (count / visible.length) * 100 : 0}%` }} />
                  </span>
                  <span className="w-6 text-right tabular-nums text-slate-500">{count}</span>
                </button>
              ))}
            </div>
            <div className={`rounded-2xl p-4 text-center ${unanswered ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
              <p className="text-3xl font-black tabular-nums">{unanswered}</p>
              <p className="text-xs font-bold">chưa trả lời</p>
            </div>
          </section>

          <div className="flex flex-col xl:flex-row gap-3 xl:items-center">
            <div className="flex p-1 bg-slate-100 rounded-xl w-full sm:w-fit" role="group" aria-label="Lọc đánh giá">
              {([["all", `Tất cả (${all.length})`], ["unanswered", `Chưa trả lời (${unanswered})`]] as [Filter, string][]).map(([f, label]) => (
                <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                  className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap ${filter === f ? "bg-white text-primary shadow-sm" : "text-slate-500"}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 xl:flex">
              <select value={stars} onChange={e => setStars(Number(e.target.value))} aria-label="Lọc theo số sao"
                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700">
                <option value={0}>Mọi số sao</option>
                {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} sao</option>)}
              </select>
              <select value={roomId} onChange={e => setRoomId(Number(e.target.value))} aria-label="Lọc theo phòng"
                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 min-w-0">
                <option value={0}>Mọi phòng</option>
                {rooms.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </div>
            {(stars || roomId || filter !== "all") ? (
              <button onClick={() => { setStars(0); setRoomId(0); setFilter("all"); }} className="text-sm font-bold text-primary hover:underline self-start xl:self-auto xl:ml-auto">
                Bỏ lọc
              </button>
            ) : null}
          </div>

          {shown.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-slate-200 text-center text-slate-500 space-y-2">
              <span className="material-symbols-outlined text-5xl text-slate-300">reviews</span>
              <p className="font-bold text-slate-700">
                {all.length === 0 ? "Chưa có đánh giá nào" : filter === "unanswered" && !stars && !roomId ? "Bạn đã trả lời hết đánh giá" : "Không có đánh giá khớp bộ lọc"}
              </p>
              {all.length === 0 && <p className="text-sm">Khách đánh giá được sau khi trả phòng.</p>}
            </div>
          ) : (
            <div className="space-y-4">
              {shown.map(r => {
                const avatar = getImageUrl(r.userAvatar);
                const isEditing = !!editing[r.id];
                const draft = drafts[r.id] ?? "";
                const hasReply = !!r.reply?.trim();
                return (
                  <article key={r.id} className={`rounded-3xl border p-5 sm:p-6 ${r.isHidden ? "bg-slate-50 border-slate-200 opacity-70" : "bg-white border-slate-200 shadow-sm"}`}>
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 shrink-0 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center text-slate-400">
                        {avatar ? <img src={avatar} alt={r.userName} className="w-full h-full object-cover" /> : <span className="material-symbols-outlined">person</span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <p className="font-bold text-slate-900">{r.userName}</p>
                          <StarRating value={r.stars} size="text-base" />
                          <span className="text-xs text-slate-400" title={formatDate(r.createdAt)}>{formatDate(r.createdAt)}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {r.roomName}{r.nights ? ` · ở ${r.nights} đêm` : ""}{r.bookingId ? ` · đơn #${r.bookingId}` : ""}
                        </p>
                      </div>
                    </div>

                    <p className={`mt-3 text-sm whitespace-pre-line ${r.comment ? "text-slate-700" : "text-slate-400 italic"}`}>
                      {r.comment || "Khách chỉ chấm sao, không viết nhận xét."}
                    </p>

                    {r.isHidden && (
                      <p className="mt-3 text-xs font-semibold text-slate-600 flex items-start gap-1.5">
                        <span className="material-symbols-outlined text-base">visibility_off</span>
                        Đã bị quản trị viên ẩn{r.hiddenReason ? `: ${r.hiddenReason}` : ""}
                      </p>
                    )}

                    {hasReply && !isEditing && (
                      <div className="mt-4 ml-0 sm:ml-14 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <p className="text-xs font-bold text-slate-600">
                            Bạn đã trả lời{r.replyAt ? ` · ${formatRelative(r.replyAt)}` : ""}
                          </p>
                          {!r.isHidden && (
                            <button onClick={() => startEdit(r)} className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">edit</span>Sửa
                            </button>
                          )}
                        </div>
                        <p className="text-sm text-slate-700 whitespace-pre-line">{r.reply}</p>
                      </div>
                    )}

                    {!r.isHidden && (!hasReply || isEditing) && (
                      <form className="mt-4 ml-0 sm:ml-14 space-y-2" onSubmit={e => { e.preventDefault(); save(r); }}>
                        <textarea
                          rows={3}
                          maxLength={MAX_REPLY}
                          value={draft}
                          onChange={e => setDrafts(d => ({ ...d, [r.id]: e.target.value }))}
                          placeholder={`Cảm ơn ${r.userName} hoặc giải thích, xin lỗi nếu có điều chưa tốt...`}
                          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-slate-400 tabular-nums">{draft.length}/{MAX_REPLY} · Trả lời công khai</span>
                          <div className="flex gap-2">
                            {isEditing && (
                              <button type="button" onClick={() => cancelEdit(r)} className="px-4 py-2 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-100">
                                Huỷ
                              </button>
                            )}
                            <button type="submit" disabled={savingId === r.id || !draft.trim()}
                              className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50">
                              {savingId === r.id ? "Đang lưu..." : isEditing ? "Lưu câu trả lời" : "Gửi trả lời"}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
