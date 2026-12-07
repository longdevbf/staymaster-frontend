"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { StatisticsService } from "@/services/statistics.service";
import { MonthlyRevenue, RevenueReport } from "@/types/api";

const MONTH_OPTIONS = [6, 12, 24];
const BAR_COLOR = "#135bec";

function formatVnd(value: number) {
  return `${value.toLocaleString("vi-VN")} đ`;
}

function shortVnd(value: number) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} tỷ`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)} k`;
  return String(value);
}

function monthLabel(month: string) {
  const [y, m] = month.split("-");
  return `T${Number(m)}/${y.slice(2)}`;
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p title={value} className="text-xl 2xl:text-2xl font-extrabold text-slate-900 mt-1 whitespace-nowrap overflow-hidden text-ellipsis tabular-nums">{value}</p>
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

/** Cột doanh thu theo tháng: một chuỗi, một màu; rê chuột hoặc focus để xem số liệu từng tháng. */
function MonthlyBars({ data }: { data: MonthlyRevenue[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...data.map(d => d.revenue), 1);
  const ticks = [1, 0.5, 0];

  return (
    <div className="relative">
      <div className="flex">
        <div className="flex flex-col justify-between h-56 pr-2 text-[10px] text-slate-400 text-right w-12 shrink-0">
          {ticks.map(t => <span key={t}>{shortVnd(max * t)}</span>)}
        </div>
        <div className="relative flex-1 h-56">
          {ticks.map(t => (
            <div key={t} className="absolute inset-x-0 border-t border-slate-100" style={{ top: `${(1 - t) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <div
                key={d.month}
                className="relative flex-1 h-full flex items-end cursor-default outline-none"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                tabIndex={0}
                aria-label={`${monthLabel(d.month)}: ${formatVnd(d.revenue)}, ${d.bookings} đơn`}
              >
                <div
                  className="w-full max-w-10 mx-auto rounded-t-[4px] transition-opacity"
                  style={{
                    height: `${(d.revenue / max) * 100}%`,
                    minHeight: d.revenue > 0 ? 2 : 0,
                    background: BAR_COLOR,
                    opacity: active === null || active === i ? 1 : 0.45,
                  }}
                />
                {active === i && (
                  <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap bg-slate-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg pointer-events-none">
                    <p className="font-bold">{monthLabel(d.month)}</p>
                    <p>{formatVnd(d.revenue)}</p>
                    <p className="text-slate-300">{d.bookings} đơn</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex pl-12 mt-2 gap-[2px]">
        {data.map((d, i) => (
          <span key={d.month} className="flex-1 text-center text-[10px] text-slate-400">
            {data.length <= 12 || i % 2 === 0 ? monthLabel(d.month) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function AdminRevenueAnalytics() {
  const [months, setMonths] = useState(12);
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    StatisticsService.getRevenueReport(months)
      .then(data => { if (!cancelled) setReport(data); })
      .catch(() => toast.error("Không tải được báo cáo doanh thu"));
    return () => { cancelled = true; };
  }, [months]);

  const periodRevenue = report?.monthly.reduce((sum, m) => sum + m.revenue, 0) ?? 0;
  const periodBookings = report?.monthly.reduce((sum, m) => sum + m.bookings, 0) ?? 0;

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8">
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
        <div className="space-y-1">
          <h1 className="text-[30px] font-extrabold tracking-tighter text-on-background leading-tight">Báo cáo doanh thu</h1>
          <p className="text-sm text-slate-500">Doanh thu từ các đơn đã hoàn tất (khách đã trả phòng), tính theo tháng trả phòng, cùng cách tính với báo cáo của chủ nhà.</p>
        </div>
        <div className="flex p-1 bg-slate-100 rounded-lg" role="group" aria-label="Khoảng thời gian">
          {MONTH_OPTIONS.map(m => (
            <button
              key={m}
              onClick={() => setMonths(m)}
              aria-pressed={months === m}
              className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${
                months === m ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {m} tháng
            </button>
          ))}
        </div>
      </div>

      {!report ? (
        <div className="flex justify-center py-24">
          <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile label={`Doanh thu ${months} tháng`} value={formatVnd(periodRevenue)} hint={`${periodBookings} đơn`} />
            <StatTile label="Tổng doanh thu" value={formatVnd(report.totalRevenue)} hint="Toàn bộ thời gian" />
            <StatTile label="Giá trị đơn trung bình" value={formatVnd(report.averageBookingValue)} />
            <StatTile
              label="Đơn hoàn tất / huỷ"
              value={`${report.completedBookings} / ${report.cancelledBookings}`}
              hint={`Trên ${report.totalBookings} đơn`}
            />
          </div>

          <section className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-900">Doanh thu theo tháng</h2>
              <button onClick={() => setShowTable(v => !v)} className="text-xs font-bold text-primary hover:underline">
                {showTable ? "Xem biểu đồ" : "Xem dạng bảng"}
              </button>
            </div>
            {showTable ? (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-widest text-slate-500 border-b border-slate-100">
                    <th className="py-2">Tháng</th>
                    <th className="py-2 text-right">Doanh thu</th>
                    <th className="py-2 text-right">Số đơn</th>
                  </tr>
                </thead>
                <tbody>
                  {report.monthly.map(m => (
                    <tr key={m.month} className="border-b border-slate-50">
                      <td className="py-2">{monthLabel(m.month)}</td>
                      <td className="py-2 text-right font-bold">{formatVnd(m.revenue)}</td>
                      <td className="py-2 text-right">{m.bookings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <MonthlyBars data={report.monthly} />
            )}
          </section>

          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <h2 className="text-lg font-bold text-slate-900 p-6 pb-4">Cơ sở có doanh thu cao nhất ({months} tháng)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left text-[10px] uppercase tracking-widest text-slate-500">
                    <th className="px-6 py-3">Cơ sở</th>
                    <th className="px-6 py-3">Thành phố</th>
                    <th className="px-6 py-3 text-right">Số đơn</th>
                    <th className="px-6 py-3 text-right">Doanh thu</th>
                    <th className="px-6 py-3 w-1/4">Tỷ trọng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.topProperties.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-500">Chưa có doanh thu.</td></tr>
                  ) : (
                    report.topProperties.map(p => {
                      const share = report.totalRevenue > 0 ? (p.revenue / report.totalRevenue) * 100 : 0;
                      return (
                        <tr key={p.propertyId}>
                          <td className="px-6 py-3 font-bold text-slate-900">{p.propertyName}</td>
                          <td className="px-6 py-3 text-slate-500">{p.city}</td>
                          <td className="px-6 py-3 text-right">{p.bookings}</td>
                          <td className="px-6 py-3 text-right font-bold">{formatVnd(p.revenue)}</td>
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full rounded-full" style={{ width: `${share}%`, background: BAR_COLOR }} />
                              </div>
                              <span className="text-xs text-slate-500 w-10 text-right">{share.toFixed(0)}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
