"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { StarRating } from "@/components/ui/StarRating";
import { ReviewService } from "@/services/review.service";
import { getImageUrl } from "@/lib/image-utils";
import { formatDate } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import type { Review, RoomReviews } from "@/types/api";

/** "Phạm Ngọc Dung" → "ND" */
export function initials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.slice(-2).map(p => p.charAt(0).toUpperCase()).join("");
}

function monthYear(value?: string): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function Avatar({ name, src, size = "h-11 w-11 text-sm" }: { name?: string | null; src?: string | null; size?: string }) {
  const [broken, setBroken] = useState(false);
  const url = getImageUrl(src);
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-black text-primary ${size}`}>
      {url && !broken ? (
        <img src={url} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function ReviewItem({ review }: { review: Review }) {
  const name = review.userName?.trim() || "Khách StayMaster";
  return (
    <li className="space-y-3 py-6 first:pt-0">
      <div className="flex items-center gap-3">
        <Avatar name={name} src={review.userAvatar} />
        <div className="min-w-0">
          <p className="truncate font-black text-slate-900">{name}</p>
          <p className="text-xs font-medium text-slate-500">
            {[monthYear(review.createdAt), review.nights ? `Ở ${review.nights} đêm` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <StarRating value={review.stars} size="text-base" />
      {review.comment && <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{review.comment}</p>}
      {review.reply && (
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-black text-slate-700">
            <span className="material-symbols-outlined text-base text-primary">reply</span>
            Phản hồi từ chủ nhà
            {review.replyAt && <span className="font-medium text-slate-400">· {formatDate(review.replyAt)}</span>}
          </p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{review.reply}</p>
        </div>
      )}
    </li>
  );
}

/**
 * Mục "Đánh giá" của trang phòng: điểm trung bình, phân bố sao, danh sách và nút "Xem thêm".
 * `initial` là trang 1 do trang phòng tải (để dùng điểm cho phần đầu trang). Đặt key={roomId} khi đổi phòng.
 */
export function RoomReviewsSection({
  roomId,
  initial,
  pageSize,
  className = "",
}: {
  roomId: number;
  initial: RoomReviews | null;
  pageSize: number;
  className?: string;
}) {
  const [extra, setExtra] = useState<Review[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exhausted, setExhausted] = useState(false);

  const count = initial?.count ?? 0;
  const items = [...(initial?.items ?? []), ...extra.filter(r => !initial?.items.some(i => i.id === r.id))];
  const hasMore = !exhausted && items.length < count && (initial?.items.length ?? 0) > 0;

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = await ReviewService.getRoomReviews(roomId, page + 1, pageSize);
      setExtra(prev => [...prev, ...next.items]);
      setPage(page + 1);
      if (!next.items.length) setExhausted(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải thêm được đánh giá");
    } finally {
      setLoadingMore(false);
    }
  };

  const distribution = initial?.distribution ?? [0, 0, 0, 0, 0];
  const average = initial?.average ?? 0;

  return (
    <section id="reviews" className={`scroll-mt-28 ${className}`}>
      <h2 className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-black text-slate-900">
        Đánh giá
        {count > 0 && (
          <span className="flex items-center gap-1 text-base font-bold text-slate-500">
            <span className="material-symbols-outlined text-lg text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
            {average.toFixed(1)} · {count} đánh giá
          </span>
        )}
      </h2>

      {!initial ? (
        <div className="h-32 animate-pulse rounded-3xl bg-slate-100" />
      ) : count === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-slate-200 px-6 py-10 text-center">
          <span className="material-symbols-outlined text-4xl text-slate-300">reviews</span>
          <p className="font-bold text-slate-600">Chưa có đánh giá — hãy là người đầu tiên sau khi ở</p>
          {initial.propertyCount > 0 && initial.propertyAverage != null && (
            <p className="text-sm text-slate-500">
              Các phòng khác của cơ sở được chấm {initial.propertyAverage.toFixed(1)}/5 qua {initial.propertyCount} đánh giá.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="mb-8 grid gap-6 rounded-3xl border border-slate-100 bg-slate-50 p-6 sm:grid-cols-[180px_1fr] sm:items-center">
            <div className="flex flex-col items-center gap-1 text-center">
              <span className="text-5xl font-black text-slate-900">{average.toFixed(1)}</span>
              <StarRating value={average} size="text-xl" />
              <span className="text-sm font-bold text-slate-500">{count} đánh giá</span>
            </div>
            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map(star => {
                const n = distribution[star - 1] ?? 0;
                const pct = count ? Math.round((n / count) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs font-bold text-slate-600">
                    <span className="flex w-9 shrink-0 items-center gap-0.5">
                      {star}
                      <span className="material-symbols-outlined text-sm text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-6 shrink-0 text-right tabular-nums text-slate-500">{n}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <ul className="divide-y divide-slate-100">
            {items.map(r => <ReviewItem key={r.id} review={r} />)}
          </ul>

          {hasMore && (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="mt-4 rounded-2xl border border-slate-200 px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingMore ? "Đang tải..." : `Xem thêm (${count - items.length})`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
