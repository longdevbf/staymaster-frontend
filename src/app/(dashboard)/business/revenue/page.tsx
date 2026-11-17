"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { formatDate, formatVnd } from "@/lib/format";
import { percent, usePublicSettings } from "@/lib/settings";
import { PartnerToolsService } from "@/services/partner-tools.service";
import type { PartnerRevenueReport } from "@/types/api";
import { RevenueChart, monthLabel } from "@/components/partner/RevenueChart";

const PERIODS = [6, 12] as const;
type Period = (typeof PERIODS)[number];

function Card({ icon, tone, label, value, hint }: { icon: string; tone: string; label: string; value: string; hint?: string }) {
  return (
    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
      <div className="flex items-center gap-2 mb-2">
        <span className={`material-symbols-outlined text-[20px] ${tone}`}>{icon}</span>
        <p className="text-sm font-semibold text-slate-500">{label}</p>
      </div>
      <p title={value} className="text-xl 2xl:text-2xl font-black text-slate-900 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">{value}</p>
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

/** Xuất bảng theo tháng ra CSV (có BOM UTF-8 để Excel hiện đúng tiếng Việt) */
function exportCsv(report: PartnerRevenueReport, months: number) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows: (string | number)[][] = [
    ["Tháng", "Bạn nhận (đ)", "Số đơn", "Số đêm", "Công suất (%)"],
    ...report.monthly.map(m => [monthLabel(m.month).long, Math.round(m.earning), m.bookings, m.nights, m.occupancy]),
    ["Tổng", Math.round(report.totalEarning), report.totalBookings, report.monthly.reduce((s, m) => s + m.nights, 0), ""],
  ];
  const csv = "﻿" + rows.map(r => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `doanh-thu-${months}-thang-${report.monthly.at(-1)?.month ?? "bao-cao"}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PartnerRevenuePage() {
  const settings = usePublicSettings();
  const [months, setMonths] = useState<Period>(12);
  const [report, setReport] = useState<PartnerRevenueReport | null>(null);
  const [loadedFor, setLoadedFor] = useState<Period | null>(null);

  useEffect(() => {
    let alive = true;
    PartnerToolsService.revenueReport(months)
      .then(r => {
        if (!alive) return;
        setReport(r);
        setLoadedFor(months);
      })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : "Không tải được báo cáo doanh thu");
        setLoadedFor(months);
      });
    return () => {
      alive = false;
    };
  }, [months]);

  const loading = loadedFor !== months;
  const totalNights = report?.monthly.reduce((s, m) => s + m.nights, 0) ?? 0;
  const avgOccupancy = report?.monthly.length ? report.monthly.reduce((s, m) => s + m.occupancy, 0) / report.monthly.length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">Báo cáo doanh thu</h1>
          <p className="text-slate-500 mt-1">
            Tiền bạn nhận từ các đơn đã hoàn tất, tính theo tháng khách trả phòng
            {report?.from ? ` (từ ${formatDate(report.from)})` : ""}.
          </p>
        </div>
        <div className="flex p-1 bg-slate-100 rounded-xl w-fit" role="group" aria-label="Khoảng thời gian">
          {PERIODS.map(p => (
            <button key={p} onClick={() => setMonths(p)} aria-pressed={months === p}
              className={`px-4 py-2 rounded-lg text-sm font-bold ${months === p ? "bg-white text-primary shadow-sm" : "text-slate-500"}`}>
              {p} tháng
            </button>
          ))}
        </div>
      </div>

      {!report && loading ? (
        <div className="flex justify-center py-24">
          <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : !report ? (
        <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-slate-200 text-center text-slate-500">
          Chưa tải được báo cáo. Thử tải lại trang.
        </div>
      ) : (
        <div className={`space-y-6 transition-opacity ${loading ? "opacity-50" : ""}`}>
          <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3 sm:gap-4">
            <Card icon="account_balance_wallet" tone="text-emerald-600" label="Đã nhận (sau phí)" value={formatVnd(report.totalEarning)} />
            <Card icon="payments" tone="text-blue-600" label="Khách đã trả" value={formatVnd(report.totalGuestPaid)} hint="Gồm phí dịch vụ và thuế" />
            <Card icon="percent" tone="text-slate-500" label="Phí dịch vụ StayMaster" value={formatVnd(report.totalPlatformFee)}
              hint={`${percent(settings.serviceFeeRate)} tiền phòng`} />
            <Card icon="receipt_long" tone="text-purple-600" label="Số đơn hoàn tất" value={String(report.totalBookings)}
              hint={`${totalNights} đêm`} />
            <Card icon="nights_stay" tone="text-amber-600" label="Trung bình mỗi đêm" value={formatVnd(report.averageNightly)}
              hint="Bạn nhận, sau phí" />
            <Card icon="event_busy" tone="text-red-500" label="Đơn huỷ" value={String(report.cancelledBookings)}
              hint="Theo ngày nhận phòng trong kỳ" />
          </div>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
              <h2 className="text-lg font-black text-slate-900">Bạn nhận theo tháng</h2>
              <p className="text-xs text-slate-500">Công suất trung bình {avgOccupancy.toFixed(1)}%</p>
            </div>
            {report.totalEarning > 0 ? (
              <RevenueChart data={report.monthly} />
            ) : (
              <p className="py-12 text-center text-sm text-slate-500">Chưa có đơn hoàn tất trong {months} tháng qua.</p>
            )}
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
                <h2 className="text-lg font-black text-slate-900">Theo tháng</h2>
                <button onClick={() => exportCsv(report, months)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:border-primary hover:text-primary">
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  Xuất CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[420px]">
                  <thead className="bg-slate-50 text-slate-500 text-xs font-bold">
                    <tr>
                      <th className="px-4 py-3 text-left">Tháng</th>
                      <th className="px-4 py-3 text-right">Bạn nhận</th>
                      <th className="px-4 py-3 text-right">Số đơn</th>
                      <th className="px-4 py-3 text-right">Số đêm</th>
                      <th className="px-4 py-3 text-right">Công suất</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...report.monthly].reverse().map(m => (
                      <tr key={m.month} className={m.earning === 0 ? "text-slate-400" : "text-slate-700"}>
                        <td className="px-4 py-3 font-semibold whitespace-nowrap">{monthLabel(m.month).long}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap">{formatVnd(m.earning)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{m.bookings}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{m.nights}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{m.occupancy}%</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 font-bold text-slate-900">
                    <tr>
                      <td className="px-4 py-3">Tổng</td>
                      <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatVnd(report.totalEarning)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{report.totalBookings}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{totalNights}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{avgOccupancy.toFixed(1)}%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden h-fit">
              <div className="p-5 border-b border-slate-100">
                <h2 className="text-lg font-black text-slate-900">Theo phòng</h2>
              </div>
              {report.byRoom.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">Chưa có phòng nào có đơn hoàn tất trong kỳ này.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[420px]">
                    <thead className="bg-slate-50 text-slate-500 text-xs font-bold">
                      <tr>
                        <th className="px-4 py-3 text-left">Phòng</th>
                        <th className="px-4 py-3 text-right">Bạn nhận</th>
                        <th className="px-4 py-3 text-right">Số đơn</th>
                        <th className="px-4 py-3 text-right">Số đêm</th>
                        <th className="px-4 py-3 text-right">Tỷ trọng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {report.byRoom.map(r => {
                        const share = report.totalEarning ? (r.earning / report.totalEarning) * 100 : 0;
                        return (
                          <tr key={r.roomId}>
                            <td className="px-4 py-3 font-semibold">{r.roomName}</td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap">{formatVnd(r.earning)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{r.bookings}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{r.nights}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <span className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                  <span className="block h-full bg-primary/80 rounded-full" style={{ width: `${share}%` }} />
                                </span>
                                <span className="tabular-nums w-10 text-right">{share.toFixed(0)}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
