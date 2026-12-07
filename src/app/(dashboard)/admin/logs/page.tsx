"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { formatDateTime } from "@/lib/format";
import { AuditService } from "@/services/audit.service";
import type { AuditLogPage } from "@/types/api";

const PAGE_SIZE = 50;

/** Tên tiếng Việt cho mã hành động; mã lạ (dữ liệu cũ) hiển thị nguyên văn. */
const ACTION_LABEL: Record<string, string> = {
  LOGIN: "Đăng nhập",
  LOGIN_FAILED: "Đăng nhập sai",
  PASSWORD_CHANGE: "Đổi mật khẩu",
  PASSWORD_RESET: "Đặt lại mật khẩu",
  BOOKING_CREATE: "Tạo đơn",
  BOOKING_CONFIRM: "Xác nhận đơn",
  BOOKING_CANCEL: "Huỷ đơn",
  BOOKING_CHECKIN: "Check-in",
  BOOKING_COMPLETE: "Hoàn tất đơn",
  ROOM_CREATE: "Tạo phòng",
  ROOM_UPDATE: "Sửa phòng",
  ROOM_APPROVE: "Duyệt phòng",
  ROOM_REJECT: "Từ chối phòng",
  ROOM_HIDE: "Ẩn phòng",
  ROOM_SHOW: "Hiện lại phòng",
  ROOM_DELETE: "Xoá phòng",
  USER_DELETE: "Xoá người dùng",
  PAYOUT_REQUEST: "Yêu cầu rút tiền",
  PAYOUT_PROCESS: "Xử lý rút tiền",
  LOGIN_LOCKED: "Đăng nhập khi bị khoá",
  USER_LOCK: "Khoá tài khoản",
  USER_UNLOCK: "Mở khoá tài khoản",
  BOOKING_EXPIRE: "Tự huỷ đơn quá hạn",
  BOOKING_REINSTATE: "Khôi phục đơn (tiền về trễ)",
  PAYMENT_NEEDS_REFUND: "Cần hoàn tiền",
  REVIEW_CREATE: "Viết đánh giá",
  REVIEW_REPLY: "Trả lời đánh giá",
  REVIEW_HIDE: "Ẩn đánh giá",
  REVIEW_SHOW: "Hiện lại đánh giá",
  ROOM_BLOCK: "Chặn ngày",
  ROOM_UNBLOCK: "Bỏ chặn ngày",
  SETTINGS_UPDATE: "Sửa cấu hình",
  USER_RESET_PASSWORD: "Cấp mật khẩu tạm",
};

const WARN_ACTIONS = new Set(["LOGIN_FAILED", "LOGIN_LOCKED", "USER_DELETE", "USER_LOCK", "ROOM_DELETE", "PAYOUT_PROCESS",
  "PAYMENT_NEEDS_REFUND", "REVIEW_HIDE", "SETTINGS_UPDATE", "USER_RESET_PASSWORD"]);

function pretty(json?: string | null) {
  if (!json) return null;
  try {
    return JSON.stringify(JSON.parse(json), null, 1).replace(/[{}"]/g, "").trim();
  } catch {
    return json;
  }
}

/** Nhật ký thao tác (SRS 3f): ai làm gì, khi nào, trên bản ghi nào. ?action=&search= mở sẵn bộ lọc. */
export default function AdminAuditLogs() {
  return (
    <Suspense fallback={null}>
      <AuditLogsInner />
    </Suspense>
  );
}

function AuditLogsInner() {
  const params = useSearchParams();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(params.get("action") ?? "");
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [query, setQuery] = useState(params.get("search") ?? "");
  const [data, setData] = useState<AuditLogPage | null>(null);

  useEffect(() => {
    let cancelled = false;
    AuditService.list({ page, pageSize: PAGE_SIZE, action: action || undefined, q: query || undefined })
      .then(d => { if (!cancelled) setData(d); })
      .catch(() => toast.error("Không tải được nhật ký"));
    return () => { cancelled = true; };
  }, [page, action, query]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Nhật ký thao tác</h1>
        <p className="text-slate-500 mt-1">Ai đã làm gì trên hệ thống: đăng nhập, đặt phòng, duyệt phòng, rút tiền…</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <select
          value={action}
          onChange={e => { setPage(1); setAction(e.target.value); }}
          className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
          aria-label="Lọc theo hành động"
        >
          <option value="">Tất cả hành động</option>
          {action && !(data?.actions ?? []).includes(action) && <option value={action}>{ACTION_LABEL[action] ?? action}</option>}
          {(data?.actions ?? []).map(a => <option key={a} value={a}>{ACTION_LABEL[a] ?? a}</option>)}
        </select>
        <form onSubmit={e => { e.preventDefault(); setPage(1); setQuery(search.trim()); }} className="flex gap-2 flex-1">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm theo email, tên người dùng hoặc mã bản ghi"
            className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold">Tìm</button>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[10px] uppercase tracking-widest text-slate-500">
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Bản ghi</th>
                <th className="px-4 py-3">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!data ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Đang tải...</td></tr>
              ) : data.items.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Không có bản ghi nào.</td></tr>
              ) : (
                data.items.map(l => (
                  <tr key={l.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {l.userId ? (
                        <>
                          <p className="font-bold text-slate-900">{l.userName ?? `#${l.userId}`}</p>
                          <p className="text-xs text-slate-500">{l.userEmail}</p>
                        </>
                      ) : <span className="text-slate-400">Hệ thống / chưa đăng nhập</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${WARN_ACTIONS.has(l.action) ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-700"}`}>
                        {ACTION_LABEL[l.action] ?? l.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {l.tableName}{l.entityKey ? ` · ${l.entityKey}` : ""}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-md">
                      {pretty(l.oldData) && <p className="whitespace-pre-line"><span className="text-slate-400">Trước: </span>{pretty(l.oldData)}</p>}
                      {pretty(l.newData) && <p className="whitespace-pre-line"><span className="text-slate-400">Sau: </span>{pretty(l.newData)}</p>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && data.total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-sm">
            <span className="text-slate-500">{data.total} bản ghi · trang {page}/{totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40">Trước</button>
              <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40">Sau</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
