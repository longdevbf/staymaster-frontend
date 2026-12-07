"use client";
/* eslint-disable @next/next/no-img-element -- ảnh chứng từ lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { formatDate, formatDateTime, formatVnd } from "@/lib/format";
import { getImageUrl } from "@/lib/image-utils";
import { percent, usePublicSettings } from "@/lib/settings";
import { confirmDialog } from "@/components/ui/dialog";
import { FinanceService } from "@/services/finance.service";
import { PartnerService } from "@/services/partner.service";
import type { BankAccount, BusinessFinanceSummary, Payout } from "@/types/api";

const ITEMS_PER_PAGE = 5;

const PAYOUT_STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  paid: { label: "Đã chuyển tiền", cls: "bg-green-100 text-green-700", dot: "bg-green-500" },
  pending: { label: "Chờ xử lý", cls: "bg-amber-100 text-amber-700", dot: "bg-amber-500" },
  rejected: { label: "Bị từ chối", cls: "bg-rose-100 text-rose-700", dot: "bg-rose-500" },
};

const emptyForm = { amount: 0, bankName: "", accountNumber: "", accountHolder: "" };

export default function BusinessPaymentsEarnings() {
  const settings = usePublicSettings();
  const [summary, setSummary] = useState<BusinessFinanceSummary | null>(null);
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [savedBanks, setSavedBanks] = useState<BankAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [payoutForm, setPayoutForm] = useState(emptyForm);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await FinanceService.getBusinessSummary());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không tải được dữ liệu tài chính. Vui lòng thử lại sau.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadPayouts = useCallback(async () => {
    try {
      setPayouts((await FinanceService.getMyPayouts()) ?? []);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không tải được lịch sử rút tiền");
      setPayouts(prev => prev ?? []);
    }
  }, []);

  useEffect(() => {
    loadSummary();
    loadPayouts();
    PartnerService.getBankAccounts()
      .then(data => setSavedBanks(data ?? []))
      .catch(() => setSavedBanks([]));
  }, [loadSummary, loadPayouts]);

  const available = summary?.availableBalance ?? 0;
  const transactions = summary?.recentTransactions ?? [];
  const pageCount = Math.max(1, Math.ceil(transactions.length / ITEMS_PER_PAGE));

  const openPayout = () => {
    const primary = savedBanks.find(b => b.isPrimary) ?? savedBanks[0];
    setPayoutForm({
      amount: available,
      bankName: primary?.bankName ?? "",
      accountNumber: primary?.accountNumber ?? "",
      accountHolder: primary?.accountHolder ?? "",
    });
    setIsModalOpen(true);
  };

  const handleSubmitPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payoutForm.amount <= 0 || payoutForm.amount > available) {
      toast.error(`Số tiền phải lớn hơn 0 và không quá ${formatVnd(available)}`);
      return;
    }
    if (!payoutForm.bankName || !payoutForm.accountNumber || !payoutForm.accountHolder) {
      toast.error("Chọn tài khoản nhận tiền");
      return;
    }
    const ok = await confirmDialog({
      title: `Rút ${formatVnd(payoutForm.amount)}?`,
      message: `Chuyển về ${payoutForm.bankName} · ${payoutForm.accountNumber} (${payoutForm.accountHolder}). Quản trị viên sẽ xử lý và gửi chứng từ chuyển khoản.`,
      confirmText: "Gửi yêu cầu",
    });
    if (!ok) return;

    setIsSubmitting(true);
    try {
      await FinanceService.createPayoutRequest(payoutForm);
      toast.success("Đã gửi yêu cầu rút tiền");
      setIsModalOpen(false);
      setPayoutForm(emptyForm);
      await Promise.all([loadPayouts(), loadSummary()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gửi yêu cầu rút tiền thất bại. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500">Đang tải dữ liệu tài chính...</p>
      </div>
    );
  }

  return (
    <>
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Số dư &amp; rút tiền</h1>
            <p className="text-slate-500 mt-1">
              Mọi số tiền ở đây là tiền bạn nhận: tiền phòng + thuế. Phí dịch vụ StayMaster ({percent(settings.serviceFeeRate)} tiền phòng) do khách trả thêm, không trừ vào giá phòng của bạn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/business/revenue" className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold hover:bg-slate-50">
              <span className="material-symbols-outlined text-[20px]">monitoring</span>
              Báo cáo doanh thu
            </Link>
            <Link href="/business/settings?tab=bank" className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold hover:bg-slate-50">
              <span className="material-symbols-outlined text-[20px]">account_balance</span>
              Tài khoản ngân hàng
            </Link>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-600 p-4 rounded-xl mb-8 flex items-center gap-3">
            <span className="material-symbols-outlined">error</span>
            <p>{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="size-10 rounded-xl bg-green-100 flex items-center justify-center text-green-600 mb-4">
              <span className="material-symbols-outlined">trending_up</span>
            </div>
            <p className="text-sm font-medium text-slate-500">Bạn đã nhận (sau phí)</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tracking-tight">{formatVnd(summary?.totalEarnings)}</p>
            {summary?.upcomingEarnings ? (
              <p className="text-xs text-slate-500 mt-1">Sắp nhận thêm {formatVnd(summary.upcomingEarnings)} khi khách trả phòng</p>
            ) : null}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="size-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 mb-4">
              <span className="material-symbols-outlined">hourglass_empty</span>
            </div>
            <p className="text-sm font-medium text-slate-500">Đang chờ rút</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tracking-tight">{formatVnd(summary?.pendingPayouts)}</p>
          </div>

          <div className="bg-primary p-6 rounded-2xl shadow-xl shadow-primary/10 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-white/80">Số dư khả dụng</p>
              <p className="text-2xl sm:text-3xl font-black text-white mt-1 tracking-tight">{formatVnd(available)}</p>
            </div>
            <button
              onClick={openPayout}
              disabled={available <= 0}
              className="mt-4 w-full py-2.5 bg-white text-primary rounded-xl text-sm font-bold hover:bg-slate-50 shadow-md disabled:opacity-60"
            >
              Yêu cầu rút tiền
            </button>
          </div>
        </div>

        {/* Đơn gần đây */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Tiền từ các đơn gần đây</h2>
            <span className="text-xs text-slate-500">Cột “Bạn nhận” là tiền khách trả trừ phí dịch vụ</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-slate-500">
                  <th className="px-6 py-3">Ngày đặt</th>
                  <th className="px-6 py-3">Mã đơn</th>
                  <th className="px-6 py-3">Khách</th>
                  <th className="px-6 py-3">Phòng</th>
                  <th className="px-6 py-3 text-right">Bạn nhận</th>
                  <th className="px-6 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">Chưa có giao dịch.</td>
                  </tr>
                ) : (
                  transactions.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map(tx => {
                    const status = normalizeBookingStatus(tx.status);
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{formatDate(tx.date)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold">
                          <Link href={`/business/checkin-out?q=${tx.id}`} className="text-primary hover:underline">#{tx.id}</Link>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{tx.customerName}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{tx.roomName}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900 text-right">{formatVnd(tx.amount)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-bold ${BOOKING_STATUS_CLASS[status]}`}>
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
          {transactions.length > ITEMS_PER_PAGE && (
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500 font-medium">
                {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, transactions.length)} / {transactions.length} đơn
              </p>
              <div className="flex items-center gap-2">
                <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold disabled:opacity-50 hover:bg-slate-100">
                  Trước
                </button>
                <button onClick={() => setCurrentPage(p => Math.min(p + 1, pageCount))} disabled={currentPage >= pageCount}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold disabled:opacity-50 hover:bg-slate-100">
                  Sau
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Lịch sử rút tiền */}
        <div className="mt-10 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Lịch sử rút tiền</h2>
            <p className="text-sm text-slate-500">Các yêu cầu rút tiền và lần chuyển khoản về tài khoản của bạn.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-slate-500">
                  <th className="px-6 py-3">Ngày yêu cầu</th>
                  <th className="px-6 py-3">Số tiền</th>
                  <th className="px-6 py-3">Tài khoản nhận</th>
                  <th className="px-6 py-3">Trạng thái</th>
                  <th className="px-6 py-3">Chứng từ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts === null ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">Đang tải lịch sử rút tiền...</td></tr>
                ) : payouts.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">Chưa có yêu cầu rút tiền.</td></tr>
                ) : (
                  payouts.map(p => {
                    const st = PAYOUT_STATUS[p.status?.toLowerCase()] ?? { label: p.status, cls: "bg-slate-100 text-slate-700", dot: "bg-slate-400" };
                    return (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors align-top">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{formatDateTime(p.createdAt)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900">{formatVnd(p.amount)}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">
                          <div className="font-semibold">{p.bankName}</div>
                          <div className="text-xs">{p.accountNumber} · {p.accountHolder}</div>
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${st.cls}`}>
                            <span className={`size-1.5 rounded-full ${st.dot}`}></span>
                            {st.label}
                          </span>
                          {p.paidAt && <p className="text-xs text-slate-500 mt-1">Ngày chuyển {formatDate(p.paidAt)}</p>}
                          {p.adminNote && <p className="text-xs text-slate-500 mt-1 max-w-[220px]">{p.adminNote}</p>}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                          {p.transactionId && <p className="text-slate-600">Mã GD: <b>{p.transactionId}</b></p>}
                          {p.proofImageUrl && (
                            <button onClick={() => setPreviewImage(getImageUrl(p.proofImageUrl))}
                              className="flex items-center gap-1 text-primary hover:underline font-bold">
                              <span className="material-symbols-outlined text-[18px]">visibility</span>
                              Xem chứng từ
                            </button>
                          )}
                          {!p.transactionId && !p.proofImageUrl && (
                            <span className="text-slate-400">{p.status === "pending" ? "Đang chờ xử lý" : "Không có"}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Số dư chi tiết */}
        <div className="mt-8 mb-12 bg-white p-6 rounded-2xl border border-slate-200">
          <h3 className="font-bold text-slate-900 mb-4">Chi tiết số dư</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Bạn nhận từ đơn đã hoàn tất (sau phí)</span>
              <span className="font-bold whitespace-nowrap">{formatVnd(summary?.totalEarnings)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Sắp nhận (đơn đã xác nhận / đang lưu trú)</span>
              <span className="font-bold text-slate-700 whitespace-nowrap">{formatVnd(summary?.upcomingEarnings)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Đang chờ rút (chưa chuyển về tài khoản)</span>
              <span className="font-bold text-amber-600 whitespace-nowrap">{formatVnd(summary?.pendingPayouts)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3">
              <span className="font-bold text-slate-900">Có thể rút</span>
              <span className="font-bold text-green-600 whitespace-nowrap">{formatVnd(available)}</span>
            </div>
            <p className="text-xs text-slate-400">
              Tiền của một đơn được cộng vào số dư khi khách trả phòng (đơn hoàn tất), sau khi trừ phí dịch vụ StayMaster.
            </p>
          </div>
        </div>
      </div>

      {/* Hộp rút tiền */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-xl font-black text-slate-900">Yêu cầu rút tiền</h3>
                <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600" aria-label="Đóng">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={handleSubmitPayout} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5" htmlFor="payout-amount">Số tiền muốn rút (đ)</label>
                  <input
                    id="payout-amount"
                    type="number"
                    required
                    min={1}
                    max={available}
                    value={payoutForm.amount || ""}
                    onChange={e => setPayoutForm({ ...payoutForm, amount: Number(e.target.value) })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                    placeholder="Nhập số tiền..."
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    {payoutForm.amount > 0 && <><b className="text-slate-700">{formatVnd(payoutForm.amount)}</b> · </>}
                    Rút tối đa <button type="button" className="font-bold text-primary hover:underline"
                      onClick={() => setPayoutForm({ ...payoutForm, amount: available })}>{formatVnd(available)}</button>
                  </p>
                </div>

                {savedBanks.length > 0 ? (
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5" htmlFor="payout-bank">Tài khoản nhận</label>
                    <select
                      id="payout-bank"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                      value={savedBanks.find(b => b.accountNumber === payoutForm.accountNumber && b.bankName === payoutForm.bankName)?.id ?? ""}
                      onChange={e => {
                        const selected = savedBanks.find(b => b.id === Number(e.target.value));
                        if (selected) {
                          setPayoutForm({ ...payoutForm, bankName: selected.bankName, accountNumber: selected.accountNumber, accountHolder: selected.accountHolder });
                        }
                      }}
                    >
                      <option value="">Chọn tài khoản</option>
                      {savedBanks.map(b => (
                        <option key={b.id} value={b.id}>{b.bankName} · {b.accountNumber} ({b.accountHolder}){b.isPrimary ? " · mặc định" : ""}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <p className="text-sm text-amber-800">
                      Bạn chưa lưu tài khoản ngân hàng nào.{" "}
                      <Link href="/business/settings?tab=bank" className="font-bold underline">Thêm tài khoản</Link> để nhận tiền.
                    </p>
                  </div>
                )}

                <div className="pt-2 flex gap-3">
                  <button type="button" onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50">
                    Huỷ
                  </button>
                  <button type="submit" disabled={isSubmitting || savedBanks.length === 0}
                    className="flex-[2] px-4 py-3 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 shadow-lg shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2">
                    {isSubmitting ? (
                      <span className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    ) : (
                      <span className="material-symbols-outlined text-[18px]">check_circle</span>
                    )}
                    Gửi yêu cầu
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Xem chứng từ */}
      {previewImage && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setPreviewImage(null)}>
          <div className="relative max-w-5xl w-full flex flex-col items-center">
            <button className="absolute -top-12 right-0 text-white hover:text-slate-300 flex items-center gap-2 font-bold" onClick={() => setPreviewImage(null)}>
              <span className="material-symbols-outlined">close</span>
              Đóng
            </button>
            <div className="bg-white p-1 rounded-2xl shadow-2xl">
              <img src={previewImage} alt="Chứng từ chuyển khoản" className="max-h-[85vh] w-auto rounded-xl object-contain"
                onClick={e => e.stopPropagation()} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
