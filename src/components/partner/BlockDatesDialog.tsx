"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { PartnerToolsService } from "@/services/partner-tools.service";
import { addDays, daysBetween, formatDay } from "./booking-dates";

const inputCls =
  "w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none";
const labelCls = "block text-sm font-bold text-slate-700 mb-1.5";

/**
 * Chặn ngày cho một phòng (bảo trì, dùng riêng...). Người dùng chọn "từ ngày" và "đến hết ngày" (đêm cuối bị chặn);
 * API nhận `to` = ngày đầu tiên phòng mở lại, nên cộng thêm 1 ngày khi gửi.
 */
export function BlockDatesDialog({
  rooms,
  today,
  initial,
  onClose,
  onSaved,
}: {
  rooms: { id: number; name: string; roomCode: string }[];
  today: string;
  initial?: { roomId?: number; from?: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [roomId, setRoomId] = useState(initial?.roomId ?? rooms[0]?.id ?? 0);
  const [from, setFrom] = useState(initial?.from && initial.from >= today ? initial.from : today);
  const [until, setUntil] = useState(initial?.from && initial.from >= today ? initial.from : today);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const nights = from && until ? daysBetween(from, until) + 1 : 0;
  const reopen = until ? addDays(until, 1) : "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId) return void toast.error("Chọn phòng cần chặn");
    if (!from || !until || nights < 1) return void toast.error("Ngày kết thúc phải từ ngày bắt đầu trở đi");
    setSaving(true);
    try {
      await PartnerToolsService.addBlock(roomId, from, reopen, reason);
      toast.success(nights === 1 ? `Đã chặn ngày ${formatDay(from)}` : `Đã chặn ${nights} đêm`);
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không chặn được ngày, vui lòng thử lại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="block-title"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="min-h-full flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <form onSubmit={submit} className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 id="block-title" className="text-lg font-black text-slate-900">Chặn ngày</h3>
              <p className="text-sm text-slate-500 mt-0.5">Khách không đặt được phòng trong những ngày này.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Đóng"
              className="h-9 w-9 shrink-0 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-400">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <label className="block">
            <span className={labelCls}>Phòng</span>
            <select className={inputCls} value={roomId} onChange={e => setRoomId(Number(e.target.value))}>
              {rooms.map(r => <option key={r.id} value={r.id}>{r.name} ({r.roomCode})</option>)}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelCls}>Từ ngày</span>
              <input type="date" required min={today} className={inputCls} value={from}
                onChange={e => {
                  const v = e.target.value;
                  setFrom(v);
                  if (v && (!until || until < v)) setUntil(v);
                }} />
            </label>
            <label className="block">
              <span className={labelCls}>Đến hết ngày</span>
              <input type="date" required min={from || today} className={inputCls} value={until} onChange={e => setUntil(e.target.value)} />
            </label>
          </div>
          {nights >= 1 && (
            <p className="text-sm text-slate-600 bg-slate-50 rounded-2xl p-3">
              Chặn <b>{nights} đêm</b>: từ ngày {formatDay(from)} đến hết ngày {formatDay(until)}. Phòng nhận khách lại từ ngày <b>{formatDay(reopen)}</b>.
            </p>
          )}

          <label className="block">
            <span className={labelCls}>Lý do (không bắt buộc)</span>
            <input maxLength={255} className={inputCls} value={reason} onChange={e => setReason(e.target.value)} placeholder="VD: Sơn lại tường, gia đình dùng" />
          </label>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50">
              Huỷ
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-3 rounded-2xl bg-slate-900 text-white text-sm font-bold hover:bg-black disabled:opacity-60">
              {saving ? "Đang lưu..." : "Chặn ngày"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
