"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { StarRating } from "@/components/ui/StarRating";
import { ReviewService } from "@/services/review.service";
import { ApiError } from "@/lib/api-client";
import type { Review } from "@/types/api";

const MAX_COMMENT = 2000;

/**
 * Hộp viết đánh giá cho một đơn đã hoàn thành (mỗi đơn một lần).
 * Gắn có điều kiện: {reviewing && <ReviewDialog ... onClose={() => setReviewing(null)} />}
 */
export function ReviewDialog({
  bookingId,
  roomName,
  onClose,
  onDone,
}: {
  bookingId: number;
  roomName?: string;
  onClose: () => void;
  onDone: (review: Review) => void;
}) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stars) {
      toast.error("Bạn chọn số sao giúp nhé");
      return;
    }
    setSending(true);
    try {
      const review = await ReviewService.create(bookingId, stars, comment);
      toast.success("Cảm ơn bạn đã đánh giá!");
      onDone(review);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không gửi được đánh giá, vui lòng thử lại");
    } finally {
      setSending(false);
    }
  };

  const close = () => {
    if (!sending) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onMouseDown={e => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={e => {
        if (e.key === "Escape") close();
      }}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-dialog-title"
        className="w-full max-w-lg space-y-5 rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="review-dialog-title" className="text-lg font-black text-slate-900">Đánh giá kỳ nghỉ</h3>
            {roomName && <p className="mt-0.5 truncate text-sm text-slate-500">{roomName} · Đơn #{bookingId}</p>}
          </div>
          <button type="button" onClick={close} aria-label="Đóng"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div>
          <p className="mb-2 text-sm font-bold text-slate-700">Bạn thấy chỗ ở thế nào?</p>
          <StarRating value={stars} onChange={setStars} size="text-4xl" label="Chọn số sao" />
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-slate-700">
            Cảm nhận của bạn <span className="font-medium text-slate-400">(không bắt buộc)</span>
          </span>
          <textarea
            rows={4}
            maxLength={MAX_COMMENT}
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Phòng sạch không? Chủ nhà có nhiệt tình không? Vị trí có tiện không?"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <span className="mt-1 block text-right text-[11px] text-slate-400">{comment.length}/{MAX_COMMENT}</span>
        </label>

        <p className="text-xs text-slate-500">Đánh giá sẽ hiện công khai trên trang phòng, kèm tên và ảnh đại diện của bạn.</p>

        <div className="flex gap-3">
          <button type="button" onClick={close} disabled={sending}
            className="flex-1 rounded-2xl border border-slate-200 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            Để sau
          </button>
          <button type="submit" disabled={sending || !stars}
            className="flex-1 rounded-2xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-40">
            {sending ? "Đang gửi..." : "Gửi đánh giá"}
          </button>
        </div>
      </form>
    </div>
  );
}
