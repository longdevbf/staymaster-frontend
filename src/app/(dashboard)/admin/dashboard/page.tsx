"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { FinanceService } from "@/services/finance.service";
import { AdminService } from "@/services/admin.service";
import type { AdminFinanceSummary, AdminTodo } from "@/types/api";
import { formatDateTime, formatVnd } from "@/lib/format";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { PageHeader, Spinner } from "@/components/admin/AdminUi";

interface TodoItem {
  key: string;
  icon: string;
  label: string;
  /** Số việc; 0 = hiện "Không có" */
  count: number;
  detail: string;
  href: string;
  tone: "amber" | "rose" | "blue";
}

const TONE: Record<TodoItem["tone"], string> = {
  amber: "bg-amber-100 text-amber-700",
  rose: "bg-rose-100 text-rose-700",
  blue: "bg-blue-100 text-blue-700",
};

function todoItems(todo: AdminTodo): TodoItem[] {
  const items: TodoItem[] = [
    {
      key: "rooms", icon: "fact_check", label: "Phòng chờ duyệt", count: todo.pendingRooms,
      detail: `${todo.pendingRooms} phòng mới đăng hoặc vừa sửa`, href: "/admin/listings?tab=pending", tone: "amber",
    },
    {
      key: "payouts", icon: "account_balance", label: "Yêu cầu rút tiền chờ duyệt", count: todo.pendingPayouts,
      detail: `${todo.pendingPayouts} yêu cầu · tổng ${formatVnd(todo.pendingPayoutAmount)}`, href: "/admin/finance", tone: "amber",
    },
    {
      key: "support", icon: "support_agent", label: "Khách đang chờ hỗ trợ", count: todo.waitingSupport,
      detail: `${todo.waitingSupport} cuộc trò chuyện chưa trả lời`, href: "/admin/inbox", tone: "blue",
    },
    {
      key: "refunds", icon: "currency_exchange", label: "Đơn cần hoàn tiền", count: todo.refundsToCheck,
      detail: `${todo.refundsToCheck} lần khách chuyển tiền cho đơn đã huỷ (30 ngày qua)`,
      href: "/admin/bookings?status=cancelled", tone: "rose",
    },
    {
      key: "reviews", icon: "sentiment_dissatisfied", label: "Đánh giá thấp tuần này", count: todo.lowReviewsThisWeek,
      detail: `${todo.lowReviewsThisWeek} đánh giá 1–2 sao đang hiện`, href: "/admin/reviews?stars=low", tone: "amber",
    },
  ];
  const logins = todo.suspiciousLogins ?? [];
  if (logins.length === 0) {
    items.push({ key: "logins", icon: "shield_person", label: "Đăng nhập sai nhiều lần", count: 0, detail: "", href: "/admin/logs", tone: "rose" });
  } else {
    // Trang nhật ký chưa nhận tham số lọc trên URL nên chỉ mở trang
    logins.forEach(l => items.push({
      key: `login-${l.account}`, icon: "shield_person", label: "Đăng nhập sai nhiều lần", count: l.attempts,
      detail: `${l.account} · ${l.attempts} lần sai trong 24 giờ`,
      href: `/admin/logs?action=LOGIN_FAILED&search=${encodeURIComponent(l.account)}`, tone: "rose",
    }));
  }
  return items;
}

function TodoBlock({ todo, failed }: { todo: AdminTodo | null; failed: boolean }) {
  if (!todo) {
    return (
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 text-sm text-slate-500">
        {failed ? "Không tải được danh sách việc cần xử lý." : "Đang kiểm tra việc cần xử lý..."}
      </section>
    );
  }
  const items = todoItems(todo);
  const open = items.filter(i => i.count > 0);
  const calm = items.filter(i => i.count === 0);

  return (
    <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="text-lg font-black text-slate-900">Cần xử lý</h2>
          <p className="text-sm text-slate-500">
            {open.length > 0 ? `${open.length} việc đang chờ bạn` : "Mọi thứ đều ổn, không có việc nào đang chờ."}
          </p>
        </div>
        <span className={`material-symbols-outlined text-3xl shrink-0 ${open.length > 0 ? "text-amber-500" : "text-emerald-500"}`}>
          {open.length > 0 ? "notifications_active" : "task_alt"}
        </span>
      </div>
      <ul className="divide-y divide-slate-100">
        {open.map(i => (
          <li key={i.key}>
            <Link href={i.href} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors">
              <span className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${TONE[i.tone]}`}>
                <span className="material-symbols-outlined text-[20px]">{i.icon}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-slate-900">{i.label}</span>
                <span className="block text-sm text-slate-500 truncate">{i.detail}</span>
              </span>
              <span className="shrink-0 text-xl font-black text-slate-900">{i.count}</span>
              <span className="material-symbols-outlined text-slate-400 shrink-0">chevron_right</span>
            </Link>
          </li>
        ))}
        {calm.map(i => (
          <li key={i.key}>
            <Link href={i.href} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-slate-50 transition-colors">
              <span className="material-symbols-outlined text-[18px] text-emerald-500 shrink-0">check_circle</span>
              <span className="flex-1 min-w-0 text-slate-600">{i.label}</span>
              <span className="text-slate-400 shrink-0">Không có</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function KpiCard({ icon, tone, label, value, hint }: { icon: string; tone: string; label: string; value: string; hint?: string }) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
      <span className={`inline-flex p-2 rounded-xl mb-3 ${tone}`}>
        <span className="material-symbols-outlined">{icon}</span>
      </span>
      <p className="text-slate-500 text-sm font-medium">{label}</p>
      <p title={value} className="text-xl 2xl:text-2xl font-black text-slate-900 mt-1 whitespace-nowrap overflow-hidden text-ellipsis tabular-nums">{value}</p>
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

const fetchAll = () =>
  Promise.allSettled([FinanceService.getAdminSummary(), AdminService.todo()]) as Promise<
    [PromiseSettledResult<AdminFinanceSummary>, PromiseSettledResult<AdminTodo>]
  >;

export default function AdminDashboard() {
  const [summary, setSummary] = useState<AdminFinanceSummary | null>(null);
  const [todo, setTodo] = useState<AdminTodo | null>(null);
  const [todoFailed, setTodoFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Hai nguồn độc lập: lỗi một bên không làm mất bên còn lại
  const apply = useCallback(
    ([s, t]: [PromiseSettledResult<AdminFinanceSummary>, PromiseSettledResult<AdminTodo>]) => {
      if (s.status === "fulfilled") {
        setSummary(s.value);
        setError(null);
      } else {
        setError(s.reason instanceof ApiError ? s.reason.message : "Không tải được số liệu tổng quan. Vui lòng thử lại sau.");
      }
      if (t.status === "fulfilled") {
        setTodo(t.value);
        setTodoFailed(false);
      } else {
        setTodoFailed(true);
      }
      setLoading(false);
    },
    [],
  );

  useEffect(() => {
    let alive = true;
    fetchAll().then(r => { if (alive) apply(r); });
    return () => { alive = false; };
  }, [apply]);

  const refresh = async () => {
    setLoading(true);
    apply(await fetchAll());
    toast.success("Đã cập nhật số liệu");
  };

  const transactions = summary?.systemTransactions ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Tổng quan" subtitle="Việc cần làm và số liệu chính của StayMaster.">
        <button type="button" onClick={refresh} disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
          {loading ? <Spinner /> : <span className="material-symbols-outlined text-[20px]">refresh</span>}
          Làm mới
        </button>
      </PageHeader>

      <TodoBlock todo={todo} failed={todoFailed} />

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-2xl flex items-center gap-3 text-sm">
          <span className="material-symbols-outlined">error</span>
          <p>{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard icon="account_balance_wallet" tone="bg-primary/10 text-primary" label="Tổng doanh thu"
          value={summary ? formatVnd(summary.totalRevenue) : "…"} />
        <KpiCard icon="savings" tone="bg-emerald-100 text-emerald-700" label="Phí dịch vụ đã thu"
          value={summary ? formatVnd(summary.platformFees) : "…"} hint="Từ các đơn đã hoàn thành" />
        <KpiCard icon="person" tone="bg-blue-100 text-blue-600" label="Tổng người dùng"
          value={summary ? summary.totalUsers.toLocaleString("vi-VN") : "…"} />
        <KpiCard icon="book_online" tone="bg-indigo-100 text-indigo-600" label="Tổng đơn đặt phòng"
          value={summary ? summary.totalBookings.toLocaleString("vi-VN") : "…"} />
        <KpiCard icon="apartment" tone="bg-amber-100 text-amber-600" label="Cơ sở lưu trú"
          value={summary ? summary.totalProperties.toLocaleString("vi-VN") : "…"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white p-5 rounded-3xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex justify-between items-center gap-3 mb-4">
            <h2 className="font-black text-slate-900">Đơn mới nhất</h2>
            <Link href="/admin/bookings" className="text-sm font-bold text-primary hover:underline">Xem tất cả</Link>
          </div>
          <div className="space-y-2">
            {transactions.slice(0, 6).map(tx => {
              const status = normalizeBookingStatus(tx.status);
              return (
                <Link key={tx.id} href={`/admin/bookings?id=${tx.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{tx.customerName}</p>
                    <p className="text-xs text-slate-500 truncate">#{tx.id} · {tx.roomName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900">{formatVnd(tx.amount)}</p>
                    <div className="flex items-center justify-end gap-2 mt-0.5">
                      <span className={`px-1.5 py-0.5 rounded border text-[11px] font-bold ${BOOKING_STATUS_CLASS[status]}`}>
                        {BOOKING_STATUS_LABEL[status]}
                      </span>
                      <span className="hidden sm:inline text-[11px] text-slate-500">{formatDateTime(tx.date)}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
            {summary && transactions.length === 0 && <p className="py-10 text-center text-slate-500">Chưa có đơn nào.</p>}
            {!summary && !error && <p className="py-10 text-center text-slate-500">Đang tải...</p>}
          </div>
        </section>

        <section className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
          <h2 className="font-black text-slate-900 mb-4">Dòng tiền</h2>
          <div className="space-y-3">
            <div className="p-4 bg-slate-50 rounded-2xl">
              <p className="text-sm text-slate-500">Đã chuyển cho chủ nhà</p>
              <p className="text-2xl font-black text-slate-900 mt-1">{summary ? formatVnd(summary.totalPayouts) : "…"}</p>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl">
              <p className="text-sm text-slate-500">Chủ nhà đang chờ rút</p>
              <p className="text-2xl font-black text-amber-600 mt-1">{todo ? formatVnd(todo.pendingPayoutAmount) : "…"}</p>
            </div>
            <Link href="/admin/finance" className="flex items-center justify-center gap-1 py-2 text-sm font-bold text-primary hover:underline">
              Mở trang Tài chính
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
