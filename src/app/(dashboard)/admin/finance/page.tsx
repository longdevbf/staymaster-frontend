"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { FinanceService } from "@/services/finance.service";
import type { AdminFinanceSummary, Payout } from "@/types/api";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { formatDate, formatDateTime, formatVnd, isoDay } from "@/lib/format";
import { getImageUrl } from "@/lib/image-utils";
import { PageHeader, TableMessage } from "@/components/admin/AdminUi";
import { PayoutProcessModal } from "@/components/admin/PayoutProcessModal";

const PAYOUT_BADGE: Record<string, { label: string; className: string }> = {
  pending: { label: "Chờ xử lý", className: "bg-amber-100 text-amber-700" },
  paid: { label: "Đã chuyển tiền", className: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "Bị từ chối", className: "bg-rose-100 text-rose-700" },
};

function KpiCard({ icon, label, value, hint, tone = "bg-primary/10 text-primary" }: {
  icon: string; label: string; value: string; hint?: string; tone?: string;
}) {
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 min-w-0">
      <span className={`inline-flex p-2 rounded-xl mb-3 ${tone}`}>
        <span className="material-symbols-outlined">{icon}</span>
      </span>
      <p className="text-sm text-slate-500 font-medium">{label}</p>
      <p title={value} className="text-xl 2xl:text-2xl font-black text-slate-900 mt-1 whitespace-nowrap overflow-hidden text-ellipsis tabular-nums">{value}</p>
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

const fetchPayouts = () => FinanceService.getAllPayouts().then(d => d ?? []);

export default function AdminFinanceOverview() {
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [summary, setSummary] = useState<AdminFinanceSummary | null>(null);
  const [processing, setProcessing] = useState<Payout | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [view, setView] = useState<"payouts" | "transactions">("payouts");

  useEffect(() => {
    let alive = true;
    fetchPayouts()
      .then(d => { if (alive) setPayouts(d); })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : "Không tải được yêu cầu rút tiền");
        setPayouts([]);
      });
    FinanceService.getAdminSummary()
      .then(s => { if (alive) setSummary(s); })
      .catch(err => { if (alive) toast.error(err instanceof ApiError ? err.message : "Không tải được số liệu tài chính"); });
    return () => { alive = false; };
  }, []);

  const afterProcess = useCallback(async () => {
    setProcessing(null);
    const [p, s] = await Promise.allSettled([fetchPayouts(), FinanceService.getAdminSummary()]);
    if (p.status === "fulfilled") setPayouts(p.value);
    if (s.status === "fulfilled") setSummary(s.value);
  }, []);
  const closeModal = useCallback(() => setProcessing(null), []);

  useEffect(() => {
    if (!previewImage) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPreviewImage(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewImage]);

  const exportTransactionsCsv = () => {
    if (!summary) return;
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [
      ["Mã đơn", "Ngày", "Phòng", "Khách hàng", "Số tiền", "Trạng thái"],
      ...summary.systemTransactions.map(t => [
        t.id, (t.date ?? "").slice(0, 10), t.roomName, t.customerName, t.amount,
        BOOKING_STATUS_LABEL[normalizeBookingStatus(t.status)],
      ]),
    ];
    // BOM để Excel đọc đúng tiếng Việt
    const csv = "﻿" + rows.map(r => r.map(escape).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `giao-dich-${isoDay()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sorted = [...(payouts ?? [])].sort((a, b) => Number(a.status !== "pending") - Number(b.status !== "pending"));
  const pending = (payouts ?? []).filter(p => p.status === "pending");
  const pendingAmount = pending.reduce((s, p) => s + p.amount, 0);
  const transactions = summary?.systemTransactions ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Tài chính" subtitle="Doanh thu, phí dịch vụ và các yêu cầu rút tiền của chủ nhà." />

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard icon="monetization_on" label="Tổng doanh thu" value={summary ? formatVnd(summary.totalRevenue) : "…"} />
        <KpiCard icon="savings" label="Phí dịch vụ đã thu" value={summary ? formatVnd(summary.platformFees) : "…"}
          hint="Từ các đơn đã hoàn thành" tone="bg-emerald-100 text-emerald-700" />
        <KpiCard icon="account_balance_wallet" label="Đã chuyển cho chủ nhà" value={summary ? formatVnd(summary.totalPayouts) : "…"} />
        <KpiCard icon="receipt_long" label="Tổng đơn đặt phòng" value={summary ? summary.totalBookings.toLocaleString("vi-VN") : "…"} />
        <KpiCard icon="person" label="Tổng người dùng" value={summary ? summary.totalUsers.toLocaleString("vi-VN") : "…"} />
      </div>

      <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-3 sm:px-5 pt-2 border-b border-slate-100 flex flex-wrap justify-between items-end gap-x-3">
          <div role="tablist" className="flex gap-1 overflow-x-auto no-scrollbar">
            {([
              ["payouts", "Yêu cầu rút tiền", pending.length],
              ["transactions", "Giao dịch gần đây", 0],
            ] as const).map(([key, label, badge]) => (
              <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)}
                className={`shrink-0 whitespace-nowrap flex items-center gap-2 border-b-2 -mb-px px-3 py-3 text-sm font-bold transition-colors ${
                  view === key ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                {label}
                {badge > 0 && <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-black">{badge}</span>}
              </button>
            ))}
          </div>
          <div className="py-2">
            {view === "payouts" ? (
              pending.length > 0 && (
                <span className="px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-bold">
                  {pending.length} cần xử lý · {formatVnd(pendingAmount)}
                </span>
              )
            ) : (
              <button type="button" onClick={exportTransactionsCsv} disabled={!transactions.length}
                className="flex items-center gap-2 px-3 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 disabled:opacity-50">
                <span className="material-symbols-outlined text-sm">download</span> Xuất CSV
              </button>
            )}
          </div>
        </div>
        {view === "payouts" ? (
        <>
        <p className="px-5 pt-3 text-sm text-slate-500">Chuyển khoản cho chủ nhà rồi bấm “Xử lý” để ghi nhận.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs font-bold text-slate-500">
                <th className="px-4 py-3">Yêu cầu</th>
                <th className="px-4 py-3">Chủ nhà</th>
                <th className="px-4 py-3 text-right">Số tiền</th>
                <th className="px-4 py-3">Tài khoản nhận</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payouts === null ? (
                <TableMessage colSpan={6}>Đang tải yêu cầu rút tiền...</TableMessage>
              ) : sorted.length === 0 ? (
                <TableMessage colSpan={6}>Chưa có yêu cầu rút tiền.</TableMessage>
              ) : (
                sorted.map(p => {
                  const badge = PAYOUT_BADGE[p.status?.toLowerCase()] ?? { label: p.status, className: "bg-slate-100 text-slate-700" };
                  const isPending = p.status === "pending";
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition-colors align-top">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-slate-900">#{String(p.id).padStart(6, "0")}</p>
                        <p className="text-xs text-slate-500 whitespace-nowrap">{formatDateTime(p.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">{p.businessName ?? `Chủ nhà #${p.partnerId}`}</td>
                      <td className="px-4 py-3 text-right font-black text-slate-900 whitespace-nowrap">{formatVnd(p.amount)}</td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-bold text-slate-900">{p.bankName}</p>
                        <p className="text-xs text-slate-500">{p.accountNumber} · {p.accountHolder}</p>
                      </td>
                      <td className="px-4 py-3 max-w-[240px]">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${badge.className}`}>{badge.label}</span>
                        {p.status === "paid" && (
                          <p className="text-xs text-slate-500 mt-1">
                            {p.paidAt ? formatDate(p.paidAt) : ""}{p.transactionId ? ` · Mã GD ${p.transactionId}` : ""}
                          </p>
                        )}
                        {p.adminNote && p.status !== "pending" && (
                          <p className={`text-xs mt-1 line-clamp-2 ${p.status === "rejected" ? "text-rose-700" : "text-slate-500"}`} title={p.adminNote}>
                            {p.status === "rejected" ? "Lý do: " : ""}{p.adminNote}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isPending ? (
                          <button type="button" onClick={() => setProcessing(p)}
                            className="px-4 py-1.5 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary/90 shadow-sm">
                            Xử lý
                          </button>
                        ) : p.proofImageUrl ? (
                          <button type="button" onClick={() => setPreviewImage(p.proofImageUrl ?? null)}
                            className="inline-flex items-center gap-1 text-primary hover:underline text-xs font-bold">
                            <span className="material-symbols-outlined text-[16px]">image</span>Xem chứng từ
                          </button>
                        ) : (
                          <span className="text-slate-400 text-xs">Đã xử lý</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs font-bold text-slate-500">
                <th className="px-4 py-3">Mã đơn</th>
                <th className="px-4 py-3">Ngày</th>
                <th className="px-4 py-3">Phòng</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3 text-right">Số tiền</th>
                <th className="px-4 py-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!summary ? (
                <TableMessage colSpan={6}>Đang tải...</TableMessage>
              ) : transactions.length === 0 ? (
                <TableMessage colSpan={6}>Chưa có giao dịch.</TableMessage>
              ) : (
                transactions.map(t => {
                  const status = normalizeBookingStatus(t.status);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3">
                        <Link href={`/admin/bookings?id=${t.id}`} className="font-mono text-xs font-bold text-primary hover:underline">#{t.id}</Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(t.date)}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{t.roomName}</td>
                      <td className="px-4 py-3 text-slate-600">{t.customerName}</td>
                      <td className="px-4 py-3 text-right font-bold whitespace-nowrap">{formatVnd(t.amount)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap ${BOOKING_STATUS_CLASS[status]}`}>
                          {BOOKING_STATUS_LABEL[status]}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        )}
      </section>

      {processing && <PayoutProcessModal key={processing.id} payout={processing} onClose={closeModal} onDone={afterProcess} />}

      {previewImage && (
        <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-4 p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setPreviewImage(null)}>
          <button type="button" className="self-end text-white hover:text-slate-300 flex items-center gap-1 font-bold"
            onClick={() => setPreviewImage(null)}>
            <span className="material-symbols-outlined">close</span>Đóng
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getImageUrl(previewImage) ?? ""} alt="Chứng từ chuyển khoản"
            className="max-h-[80vh] max-w-full w-auto rounded-2xl object-contain bg-white p-1 shadow-2xl"
            onClick={e => e.stopPropagation()} />
          <p className="px-5 py-2 bg-slate-900 text-white rounded-full text-sm font-bold">Chứng từ chuyển khoản</p>
        </div>
      )}
    </div>
  );
}
