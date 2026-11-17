"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { RoomService } from "@/services/room.service";
import type { Room } from "@/types/api";
import { getImageUrl } from "@/lib/image-utils";
import { formatVnd } from "@/lib/format";
import { normalizeText } from "@/lib/text";
import { confirmDialog, promptDialog } from "@/components/ui/dialog";
import {
  FilterTabs, PageHeader, Pagination, SearchBox, Spinner, TableMessage, useQueryUpdater,
} from "@/components/admin/AdminUi";
import {
  LISTING_BADGE, RoomPreview, listingState, roomImages, suggestRejectReason, type ListingState,
} from "@/components/admin/RoomPreview";

const PAGE_SIZE = 20;
type Tab = "all" | ListingState;
const TABS: Tab[] = ["all", "pending", "approved", "hidden", "rejected"];
const TAB_LABEL: Record<Tab, string> = {
  all: "Tất cả", pending: "Chờ duyệt", approved: "Đang hiển thị", hidden: "Đã ẩn", rejected: "Bị từ chối",
};

export default function AdminListingsPage() {
  return (
    <Suspense fallback={null}>
      <AdminListings />
    </Suspense>
  );
}

function AdminListings() {
  const params = useSearchParams();
  const setQuery = useQueryUpdater();
  const tabParam = params.get("tab") as Tab | null;
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : "all";

  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const fetchRooms = () => RoomService.getAdminRooms().then(data => data ?? []);

  useEffect(() => {
    let alive = true;
    fetchRooms()
      .then(data => { if (alive) setRooms(data); })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : "Không tải được danh sách phòng");
        setRooms([]);
      });
    return () => { alive = false; };
  }, []);

  const searched = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return rooms ?? [];
    return (rooms ?? []).filter(r =>
      [r.name, r.roomCode, r.propertyName, r.fullAddress, r.propertyLocation].some(v => normalizeText(v).includes(q)));
  }, [rooms, search]);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: searched.length, pending: 0, approved: 0, hidden: 0, rejected: 0 };
    searched.forEach(r => { c[listingState(r)]++; });
    return c;
  }, [searched]);

  const filtered = useMemo(
    // Phòng chờ duyệt lên đầu
    () => [...(tab === "all" ? searched : searched.filter(r => listingState(r) === tab))]
      .sort((a, b) => Number(listingState(b) === "pending") - Number(listingState(a) === "pending")),
    [searched, tab],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const preview = previewId !== null ? rooms?.find(r => r.id === previewId) ?? null : null;

  const run = async (id: number, call: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    try {
      await call();
      toast.success(done);
      setRooms(await fetchRooms());
      return true;
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Thao tác không thành công");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const approve = async (room: Room, fromPreview = false) => {
    if (!fromPreview) {
      const ok = await confirmDialog({
        title: `Duyệt phòng “${room.name}”?`,
        message: "Phòng sẽ hiện ngay trên trang tìm kiếm. Bấm “Xem trước” nếu bạn muốn xem kỹ ảnh và mô tả trước.",
        confirmText: "Duyệt phòng",
      });
      if (!ok) return;
    }
    if (await run(room.id, () => RoomService.approveRoom(room.id), "Đã duyệt, phòng đang hiển thị")) setPreviewId(null);
  };

  const reject = async (room: Room) => {
    const reason = await promptDialog({
      title: `Từ chối phòng “${room.name}”?`,
      message: "Chủ nhà sẽ thấy lý do này để sửa lại rồi gửi duyệt lần nữa. Gợi ý sẵn dựa trên những gì phòng còn thiếu, bạn có thể sửa.",
      label: "Lý do từ chối (nên ghi)",
      placeholder: "Ví dụ: Ảnh mờ, chưa thấy rõ phòng tắm.",
      defaultValue: suggestRejectReason(room),
      multiline: true,
      maxLength: 500,
      confirmText: "Từ chối",
      danger: true,
    });
    if (reason === null) return;
    if (await run(room.id, () => RoomService.rejectRoom(room.id, reason || undefined), "Đã từ chối và báo cho chủ nhà")) setPreviewId(null);
  };

  const hide = async (room: Room) => {
    const ok = await confirmDialog({
      title: `Ẩn phòng “${room.name}”?`,
      message: "Khách sẽ không tìm thấy phòng này nữa. Các đơn đã đặt vẫn giữ nguyên. Bạn có thể hiện lại bất cứ lúc nào.",
      confirmText: "Ẩn phòng",
      danger: true,
    });
    if (ok) await run(room.id, () => RoomService.hideRoom(room.id), "Đã ẩn phòng");
  };

  const show = (room: Room) => run(room.id, () => RoomService.showRoom(room.id), "Đã hiển thị lại phòng");

  const remove = async (room: Room) => {
    const ok = await confirmDialog({
      title: `Xoá vĩnh viễn “${room.name}”?`,
      message: "Không khôi phục được. Phòng đã có đơn đặt sẽ được ẩn thay vì xoá. Nếu chỉ muốn tạm gỡ, hãy dùng “Ẩn”.",
      confirmText: "Xoá phòng",
      danger: true,
    });
    if (ok && (await run(room.id, () => RoomService.deleteRoom(room.id), "Đã xoá phòng"))) setPreviewId(null);
  };

  const iconBtn = "p-2 rounded-lg transition-colors disabled:opacity-40";

  return (
    <div className="space-y-6">
      <PageHeader title="Duyệt phòng" subtitle="Xem trước phòng như khách thấy, rồi duyệt, từ chối hoặc ẩn." />

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 space-y-3">
        <SearchBox live placeholder="Tìm theo tên phòng, mã phòng, cơ sở hoặc địa chỉ" onSearch={q => { setSearch(q); setPage(1); }} />
        <FilterTabs<Tab>
          label="Lọc theo trạng thái"
          value={tab}
          onChange={v => { setPage(1); setQuery({ tab: v === "all" ? null : v }); }}
          tabs={TABS.map(t => ({ value: t, label: TAB_LABEL[t], count: counts[t] }))}
        />
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                <th className="px-4 py-3">Phòng</th>
                <th className="px-4 py-3">Giá và sức chứa</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rooms === null ? (
                <TableMessage colSpan={4}>Đang tải danh sách phòng...</TableMessage>
              ) : shown.length === 0 ? (
                <TableMessage colSpan={4}>
                  {tab === "pending" && !search ? "Không có phòng nào chờ duyệt." : "Không có phòng nào khớp với bộ lọc."}
                </TableMessage>
              ) : (
                shown.map(room => {
                  const state = listingState(room);
                  const img = roomImages(room)[0];
                  const busy = busyId === room.id;
                  return (
                    <tr key={room.id} className="hover:bg-slate-50 transition-colors align-top">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => setPreviewId(room.id)} className="flex items-center gap-3 text-left group">
                          <span className="h-14 w-20 shrink-0 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center text-slate-400">
                            {img ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={getImageUrl(img) ?? ""} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="material-symbols-outlined">image</span>
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-bold text-slate-900 group-hover:text-primary">{room.name}</span>
                            <span className="block text-xs text-slate-500">{room.roomCode} · {room.propertyName}</span>
                            <span className="block text-xs text-slate-400">{roomImages(room).length} ảnh</span>
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{formatVnd(room.basePrice)} <span className="font-normal text-slate-500">/ đêm</span></p>
                        {!!room.weekendPrice && room.weekendPrice > 0 && (
                          <p className="text-xs text-slate-500">Cuối tuần: {formatVnd(room.weekendPrice)}</p>
                        )}
                        <p className="text-xs text-slate-500">Tối đa {room.capacity} khách{room.bedCount ? ` · ${room.bedCount} giường` : ""}</p>
                      </td>
                      <td className="px-4 py-3 max-w-[260px]">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${LISTING_BADGE[state].className}`}>
                          {LISTING_BADGE[state].label}
                        </span>
                        {state === "rejected" && (
                          <p className="mt-1 text-xs text-rose-700 line-clamp-2" title={room.rejectReason ?? undefined}>
                            {room.rejectReason ? `Lý do: ${room.rejectReason}` : "Không ghi lý do"}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end items-center gap-1">
                          {busy && <Spinner className="size-4 text-slate-400 mr-1" />}
                          <button type="button" onClick={() => setPreviewId(room.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 mr-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50">
                            <span className="material-symbols-outlined text-[16px]">visibility</span>Xem trước
                          </button>
                          {(state === "pending" || state === "rejected") && (
                            <button type="button" disabled={busy} onClick={() => approve(room)} className={`${iconBtn} text-emerald-600 hover:bg-emerald-50`} title="Duyệt" aria-label="Duyệt">
                              <span className="material-symbols-outlined text-[20px]">check_circle</span>
                            </button>
                          )}
                          {state === "pending" && (
                            <button type="button" disabled={busy} onClick={() => reject(room)} className={`${iconBtn} text-rose-600 hover:bg-rose-50`} title="Từ chối" aria-label="Từ chối">
                              <span className="material-symbols-outlined text-[20px]">cancel</span>
                            </button>
                          )}
                          {state === "approved" && (
                            <button type="button" disabled={busy} onClick={() => hide(room)} className={`${iconBtn} text-orange-600 hover:bg-orange-50`} title="Ẩn" aria-label="Ẩn">
                              <span className="material-symbols-outlined text-[20px]">visibility_off</span>
                            </button>
                          )}
                          {state === "hidden" && (
                            <button type="button" disabled={busy} onClick={() => show(room)} className={`${iconBtn} text-blue-600 hover:bg-blue-50`} title="Hiện lại" aria-label="Hiện lại">
                              <span className="material-symbols-outlined text-[20px]">visibility</span>
                            </button>
                          )}
                          <button type="button" disabled={busy} onClick={() => remove(room)} className={`${iconBtn} text-slate-400 hover:text-red-600 hover:bg-red-50`} title="Xoá vĩnh viễn" aria-label="Xoá vĩnh viễn">
                            <span className="material-symbols-outlined text-[20px]">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={currentPage} pageSize={PAGE_SIZE} total={filtered.length} onPage={setPage} unit="phòng" />
      </div>

      {preview && (
        <RoomPreview
          key={preview.id}
          room={preview}
          onClose={() => setPreviewId(null)}
          actions={<PreviewActions room={preview} busy={busyId === preview.id}
            onApprove={() => approve(preview, true)} onReject={() => reject(preview)}
            onHide={() => hide(preview)} onShow={() => show(preview)} />}
        />
      )}
    </div>
  );
}

function PreviewActions({ room, busy, onApprove, onReject, onHide, onShow }: {
  room: Room; busy: boolean; onApprove: () => void; onReject: () => void; onHide: () => void; onShow: () => void;
}) {
  const state = listingState(room);
  const btn = "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50";
  return (
    <>
      {state === "pending" && (
        <button type="button" disabled={busy} onClick={onReject} className={`${btn} border border-rose-200 bg-white text-rose-700 hover:bg-rose-50`}>
          <span className="material-symbols-outlined text-[18px]">cancel</span>Từ chối
        </button>
      )}
      {(state === "pending" || state === "rejected") && (
        <button type="button" disabled={busy} onClick={onApprove} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
          {busy ? <Spinner /> : <span className="material-symbols-outlined text-[18px]">check_circle</span>}Duyệt
        </button>
      )}
      {state === "approved" && (
        <button type="button" disabled={busy} onClick={onHide} className={`${btn} border border-orange-200 bg-white text-orange-700 hover:bg-orange-50`}>
          <span className="material-symbols-outlined text-[18px]">visibility_off</span>Ẩn phòng
        </button>
      )}
      {state === "hidden" && (
        <button type="button" disabled={busy} onClick={onShow} className={`${btn} bg-primary text-white hover:bg-primary/90`}>
          <span className="material-symbols-outlined text-[18px]">visibility</span>Hiện lại
        </button>
      )}
    </>
  );
}
