"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { AdminService } from "@/services/admin.service";
import { BookingService } from "@/services/booking.service";
import type { AdminBookingPage, Booking, BookingStatus } from "@/types/api";
import { formatDate, formatVnd } from "@/lib/format";
import { BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { promptDialog } from "@/components/ui/dialog";
import { FilterTabs, PageHeader, Pagination, SearchBox, TableMessage, useQueryUpdater } from "@/components/admin/AdminUi";
import { BookingDetail, BookingStatusBadge } from "@/components/admin/BookingDetail";

const PAGE_SIZE = 20;
type Tab = "all" | BookingStatus;
const TABS: Tab[] = ["all", "pending", "confirmed", "checked_in", "completed", "cancelled"];

export default function AdminBookingsPage() {
  return (
    <Suspense fallback={null}>
      <AdminBookings />
    </Suspense>
  );
}

function AdminBookings() {
  const params = useSearchParams();
  const setQuery = useQueryUpdater();

  // Bộ lọc nằm trên URL để mở được từ thanh tìm kiếm, thông báo, trang Tổng quan
  const statusParam = params.get("status") as Tab | null;
  const status: Tab = statusParam && TABS.includes(statusParam) ? statusParam : "all";
  const idParam = Number(params.get("id")) || null;
  const search = params.get("search") ?? (idParam ? String(idParam) : "");
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const propertyId = Number(params.get("propertyId")) || undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [reloadTick, setReloadTick] = useState(0);
  const queryKey = JSON.stringify({ status, search, from, to, propertyId, page, reloadTick });
  const [result, setResult] = useState<{ key: string; data: AdminBookingPage | null } | null>(null);
  const loading = result?.key !== queryKey;
  const data = result?.data ?? null;

  const [properties, setProperties] = useState<{ id: number; name: string; city?: string }[]>([]);
  const [busy, setBusy] = useState(false);

  // Mở chi tiết khi URL có ?id= (cả khi URL đổi lúc đang ở trang này)
  const [openId, setOpenId] = useState<number | null>(idParam);
  const [seenIdParam, setSeenIdParam] = useState<number | null>(idParam);
  if (idParam !== seenIdParam) {
    setSeenIdParam(idParam);
    setOpenId(idParam);
  }
  const [single, setSingle] = useState<Booking | null>(null);

  useEffect(() => {
    let alive = true;
    AdminService.bookings({
      status: status === "all" ? undefined : status,
      from: from || undefined,
      to: to || undefined,
      propertyId,
      search: search || undefined,
      page,
      pageSize: PAGE_SIZE,
    })
      .then(d => { if (alive) setResult({ key: queryKey, data: d }); })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : "Không tải được danh sách đơn");
        setResult({ key: queryKey, data: null });
      });
    return () => { alive = false; };
  }, [queryKey, status, from, to, propertyId, search, page]);

  useEffect(() => {
    let alive = true;
    AdminService.properties()
      .then(list => { if (alive) setProperties(list ?? []); })
      .catch(() => { /* bộ lọc cơ sở không bắt buộc */ });
    return () => { alive = false; };
  }, []);

  const listed = openId !== null ? data?.items.find(b => b.id === openId) : undefined;
  const needSingle = openId !== null && !loading && !listed;
  // Đơn không có trong trang hiện tại (mở từ ?id= hoặc sau khi đổi lọc): tải riêng
  useEffect(() => {
    if (!needSingle || openId === null) return;
    let alive = true;
    BookingService.getBooking(openId)
      .then(b => { if (alive) setSingle(b); })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : `Không tìm thấy đơn #${openId}`);
        setOpenId(null);
      });
    return () => { alive = false; };
  }, [needSingle, openId]);
  const detail = listed ?? (single && single.id === openId ? single : null);

  const counts = data?.counts ?? {};
  const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);
  const hasFilters = !!(search || from || to || propertyId);
  const badRange = !!from && !!to && from > to;

  const cancel = async (b: Booking) => {
    const reason = await promptDialog({
      title: `Huỷ đơn #${b.id}?`,
      message:
        normalizeBookingStatus(b.status) === "confirmed"
          ? "Khách đã thanh toán đơn này: sau khi huỷ, hãy hoàn tiền cho khách. Khách và chủ nhà sẽ nhận thông báo kèm lý do."
          : "Phòng sẽ được mở lại cho người khác đặt. Khách và chủ nhà sẽ nhận thông báo kèm lý do.",
      label: "Lý do huỷ (khách sẽ thấy)",
      placeholder: "Ví dụ: Cơ sở báo phòng hỏng điều hoà, không thể đón khách.",
      required: true,
      multiline: true,
      maxLength: 500,
      confirmText: "Huỷ đơn",
      cancelText: "Quay lại",
      danger: true,
    });
    if (reason === null) return;
    setBusy(true);
    try {
      const updated = await BookingService.cancelBooking(b.id, reason);
      setSingle(updated);
      toast.success(`Đã huỷ đơn #${b.id}`);
      setReloadTick(t => t + 1);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không huỷ được đơn");
    } finally {
      setBusy(false);
    }
  };

  const invoice = async (b: Booking) => {
    setBusy(true);
    try {
      await BookingService.downloadInvoice(b.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được hoá đơn");
    } finally {
      setBusy(false);
    }
  };

  const inputCls = "px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none";

  return (
    <div className="space-y-6">
      <PageHeader title="Quản lý đơn" subtitle="Tất cả đơn đặt phòng trên StayMaster. Bấm vào một đơn để xem chi tiết." />

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 space-y-3">
        <SearchBox
          key={search}
          initial={search}
          placeholder="Tìm mã đơn, tên khách, email, số điện thoại, phòng hoặc cơ sở"
          onSearch={q => setQuery({ search: q, id: null, page: null })}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 items-end">
          <label className="block min-w-0">
            <span className="block text-xs font-bold text-slate-500 mb-1">Cơ sở</span>
            <select value={propertyId ?? ""} onChange={e => setQuery({ propertyId: e.target.value, page: null })} className={`${inputCls} w-full`}>
              <option value="">Tất cả cơ sở</option>
              {properties.map(p => (
                <option key={p.id} value={p.id}>{p.name}{p.city ? ` · ${p.city}` : ""}</option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="block text-xs font-bold text-slate-500 mb-1">Ở từ ngày</span>
            <input type="date" value={from} max={to || undefined} onChange={e => setQuery({ from: e.target.value, page: null })} className={`${inputCls} w-full`} />
          </label>
          <label className="block min-w-0">
            <span className="block text-xs font-bold text-slate-500 mb-1">Đến ngày</span>
            <input type="date" value={to} min={from || undefined} onChange={e => setQuery({ to: e.target.value, page: null })} className={`${inputCls} w-full`} />
          </label>
          {hasFilters ? (
            <button type="button" onClick={() => setQuery({ search: null, id: null, from: null, to: null, propertyId: null, page: null })}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 whitespace-nowrap">
              Xoá bộ lọc
            </button>
          ) : <span className="hidden lg:block" />}
        </div>
        {badRange && <p className="text-xs text-rose-600">Ngày bắt đầu đang sau ngày kết thúc.</p>}
        <FilterTabs<Tab>
          label="Lọc theo trạng thái"
          value={status}
          onChange={v => setQuery({ status: v === "all" ? null : v, page: null })}
          tabs={TABS.map(t => ({
            value: t,
            label: t === "all" ? "Tất cả" : BOOKING_STATUS_LABEL[t],
            count: data ? (t === "all" ? totalAll : counts[t] ?? 0) : undefined,
          }))}
        />
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 text-sm">
          <span className="text-slate-600">
            {data ? <><b className="text-slate-900">{data.total}</b> đơn khớp bộ lọc</> : loading ? "Đang tải..." : "—"}
          </span>
          {data && (
            <span className="text-slate-600">
              Tổng giá trị <b className="text-slate-900">{formatVnd(data.totalValue)}</b>
              <span className="text-slate-400"> (không tính đơn đã huỷ)</span>
            </span>
          )}
        </div>
        <div className={`overflow-x-auto transition-opacity ${loading && data ? "opacity-60" : ""}`}>
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                <th className="px-4 py-3">Mã đơn</th>
                <th className="px-4 py-3">Khách</th>
                <th className="px-4 py-3">Phòng / cơ sở</th>
                <th className="px-4 py-3">Ngày ở</th>
                <th className="px-4 py-3 text-right">Số tiền</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Ngày đặt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!data ? (
                <TableMessage colSpan={7}>{loading ? "Đang tải đơn..." : "Không tải được danh sách đơn."}</TableMessage>
              ) : data.items.length === 0 ? (
                <TableMessage colSpan={7}>{hasFilters || status !== "all" ? "Không có đơn nào khớp với bộ lọc." : "Chưa có đơn nào."}</TableMessage>
              ) : (
                data.items.map(b => (
                  <tr key={b.id} onClick={() => setOpenId(b.id)}
                    className={`cursor-pointer hover:bg-slate-50 transition-colors ${openId === b.id ? "bg-primary/5" : ""}`}>
                    <td className="px-4 py-3">
                      <button type="button" onClick={e => { e.stopPropagation(); setOpenId(b.id); }}
                        className="font-mono font-bold text-primary hover:underline">#{b.id}</button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{b.userName}</p>
                      <p className="text-xs text-slate-500">{b.userPhone || b.userEmail || "—"}</p>
                    </td>
                    <td className="px-4 py-3 max-w-[240px]">
                      <p className="font-medium text-slate-900 truncate">{b.roomName}</p>
                      <p className="text-xs text-slate-500 truncate">{b.propertyName ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-slate-900">{formatDate(b.checkIn)} → {formatDate(b.checkOut)}</p>
                      <p className="text-xs text-slate-500">{b.nights} đêm{b.guestCount ? ` · ${b.guestCount} khách` : ""}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">{formatVnd(b.totalPrice)}</td>
                    <td className="px-4 py-3"><BookingStatusBadge status={b.status} /></td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(b.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && (
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} unit="đơn"
            onPage={p => setQuery({ page: p === 1 ? null : p })} />
        )}
      </div>

      {detail && (
        <BookingDetail
          booking={detail}
          busy={busy}
          onClose={() => setOpenId(null)}
          onCancel={() => cancel(detail)}
          onInvoice={() => invoice(detail)}
        />
      )}
    </div>
  );
}

