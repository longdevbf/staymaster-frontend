"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { ReviewService } from "@/services/review.service";
import type { PagedReviews, Review } from "@/types/api";
import { formatDate } from "@/lib/format";
import { confirmDialog, promptDialog } from "@/components/ui/dialog";
import { StarRating } from "@/components/ui/StarRating";
import { Avatar, FilterTabs, PageHeader, Pagination, SearchBox, Spinner, useQueryUpdater } from "@/components/admin/AdminUi";

const PAGE_SIZE = 20;
/** Backend tối đa 100 mục mỗi lần; bộ lọc "1–2 sao" gộp hai lần gọi */

type StatusFilter = "all" | "visible" | "hidden";
type StarsFilter = "all" | "low" | "1" | "2" | "3" | "4" | "5";
const STARS: StarsFilter[] = ["all", "low", "1", "2", "3", "4", "5"];
const STARS_LABEL: Record<StarsFilter, string> = {
  all: "Mọi số sao", low: "1–2 sao", 1: "1 sao", 2: "2 sao", 3: "3 sao", 4: "4 sao", 5: "5 sao",
};

export default function AdminReviewsPage() {
  return (
    <Suspense fallback={null}>
      <AdminReviews />
    </Suspense>
  );
}

function AdminReviews() {
  const params = useSearchParams();
  const setQuery = useQueryUpdater();

  const search = params.get("search") ?? "";
  const statusParam = params.get("status") as StatusFilter | null;
  const status: StatusFilter = statusParam === "visible" || statusParam === "hidden" ? statusParam : "all";
  const starsParam = params.get("stars") as StarsFilter | null;
  const stars: StarsFilter = starsParam && STARS.includes(starsParam) ? starsParam : "all";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [reloadTick, setReloadTick] = useState(0);
  const queryKey = JSON.stringify({ search, status, stars, page, reloadTick });
  const [result, setResult] = useState<{ key: string; data: PagedReviews | null } | null>(null);
  const loading = result?.key !== queryKey;
  const data = result?.data ?? null;
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const request = ReviewService.getAdminReviews({
      search: search || undefined,
      status: status === "all" ? undefined : status,
      stars: stars === "all" || stars === "low" ? undefined : Number(stars),
      maxStars: stars === "low" ? 2 : undefined,
      page,
      pageSize: PAGE_SIZE,
    });
    request
      .then(d => { if (alive) setResult({ key: queryKey, data: d }); })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : "Không tải được đánh giá");
        setResult({ key: queryKey, data: null });
      });
    return () => { alive = false; };
  }, [queryKey, search, status, stars, page]);

  const run = async (id: number, call: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    try {
      await call();
      toast.success(done);
      setReloadTick(t => t + 1);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Thao tác không thành công");
    } finally {
      setBusyId(null);
    }
  };

  const hide = async (r: Review) => {
    const reason = await promptDialog({
      title: "Ẩn đánh giá này?",
      message: `Đánh giá của ${r.userName} sẽ không còn hiện trên trang phòng và không tính vào điểm trung bình. Người viết sẽ nhận thông báo kèm lý do.`,
      label: "Lý do ẩn (bắt buộc)",
      placeholder: "Ví dụ: Có lời lẽ xúc phạm, thông tin cá nhân, hoặc quảng cáo.",
      required: true,
      multiline: true,
      maxLength: 500,
      confirmText: "Ẩn đánh giá",
      danger: true,
    });
    if (reason === null) return;
    await run(r.id, () => ReviewService.hide(r.id, reason), "Đã ẩn đánh giá");
  };

  const show = async (r: Review) => {
    const ok = await confirmDialog({
      title: "Hiện lại đánh giá này?",
      message: "Đánh giá sẽ hiện lại trên trang phòng và được tính vào điểm trung bình.",
      confirmText: "Hiện lại",
    });
    if (ok) await run(r.id, () => ReviewService.show(r.id), "Đã hiện lại đánh giá");
  };

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Đánh giá" subtitle="Kiểm duyệt đánh giá của khách. Chỉ ẩn khi vi phạm (xúc phạm, quảng cáo, thông tin cá nhân), không ẩn vì chê." />

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 space-y-3">
        <SearchBox key={search} initial={search} placeholder="Tìm theo nội dung, tên khách, phòng hoặc cơ sở"
          onSearch={q => setQuery({ search: q, page: null })} />
        <div className="flex flex-col xl:flex-row xl:items-center gap-3 xl:justify-between">
          <FilterTabs<StatusFilter> label="Lọc theo trạng thái" value={status}
            onChange={v => setQuery({ status: v === "all" ? null : v, page: null })}
            tabs={[{ value: "all", label: "Tất cả" }, { value: "visible", label: "Đang hiện" }, { value: "hidden", label: "Đã ẩn" }]} />
          <FilterTabs<StarsFilter> label="Lọc theo số sao" value={stars}
            onChange={v => setQuery({ stars: v === "all" ? null : v, page: null })}
            tabs={STARS.map(s => ({ value: s, label: STARS_LABEL[s] }))} />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 text-sm text-slate-600 flex items-center gap-2">
          {loading && <Spinner className="size-4 text-slate-400" />}
          {data ? <span><b className="text-slate-900">{data.total}</b> đánh giá</span> : loading ? "Đang tải..." : "Không tải được đánh giá."}
        </div>

        {data && items.length === 0 ? (
          <p className="px-4 py-12 text-center text-slate-500">
            {search || status !== "all" || stars !== "all" ? "Không có đánh giá nào khớp với bộ lọc." : "Chưa có đánh giá nào."}
          </p>
        ) : (
          <ul className={`divide-y divide-slate-100 transition-opacity ${loading && data ? "opacity-60" : ""}`}>
            {items.map(r => (
              <li key={r.id} className={`p-4 sm:p-5 ${r.isHidden ? "bg-slate-50" : ""}`}>
                <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <Avatar name={r.userName} src={r.userAvatar} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <StarRating value={r.stars} size="text-lg" />
                        <span className="font-bold text-slate-900">{r.userName}</span>
                        <span className="text-xs text-slate-400">{formatDate(r.createdAt)}</span>
                        {r.isHidden && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-bold">
                            <span className="material-symbols-outlined text-[14px]">visibility_off</span>Đã ẩn
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <a href={`/rooms/${r.roomId}`} target="_blank" rel="noreferrer" className="hover:text-primary hover:underline">{r.roomName}</a>
                        {" · "}{r.propertyName}{r.city && r.city !== "Chưa cập nhật" ? `, ${r.city}` : ""}
                        {r.nights ? ` · ở ${r.nights} đêm` : ""}
                      </p>
                      <p className={`mt-2 text-sm whitespace-pre-line break-words ${r.comment ? "text-slate-800" : "text-slate-400 italic"}`}>
                        {r.comment || "Khách chỉ chấm sao, không viết nhận xét."}
                      </p>
                      {r.reply && (
                        <div className="mt-3 p-3 rounded-2xl bg-blue-50/70 border border-blue-100 text-sm">
                          <p className="text-xs font-bold text-blue-800 mb-1">
                            Chủ nhà trả lời{r.replyAt ? ` · ${formatDate(r.replyAt)}` : ""}
                          </p>
                          <p className="text-slate-700 whitespace-pre-line break-words">{r.reply}</p>
                        </div>
                      )}
                      {r.isHidden && (
                        <p className="mt-3 text-xs text-slate-600">
                          <b>Lý do ẩn:</b> {r.hiddenReason || "Không ghi lý do."}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex sm:flex-col gap-2 sm:items-end shrink-0 pl-13 sm:pl-0">
                    {r.isHidden ? (
                      <button type="button" disabled={busyId === r.id} onClick={() => show(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-white disabled:opacity-50">
                        {busyId === r.id ? <Spinner /> : <span className="material-symbols-outlined text-[16px]">visibility</span>}Hiện lại
                      </button>
                    ) : (
                      <button type="button" disabled={busyId === r.id} onClick={() => hide(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                        {busyId === r.id ? <Spinner /> : <span className="material-symbols-outlined text-[16px]">visibility_off</span>}Ẩn
                      </button>
                    )}
                    {r.bookingId && (
                      <Link href={`/admin/bookings?id=${r.bookingId}`} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-primary hover:underline">
                        Xem đơn #{r.bookingId}
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && (
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} unit="đánh giá"
            onPage={p => setQuery({ page: p === 1 ? null : p })} />
        )}
      </div>
    </div>
  );
}
