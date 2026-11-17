"use client";

import { useEffect, useState } from "react";
import { FinanceService } from "@/services/finance.service";
import { PartnerService } from "@/services/partner.service";
import { BankAccount, BusinessFinanceSummary, Payout } from "@/types/api";
import { format } from "date-fns";
import Link from 'next/link';
import { BOOKING_STATUS_LABEL } from "@/lib/booking-status";

export default function BusinessPaymentsEarnings() {
  const [summary, setSummary] = useState<BusinessFinanceSummary | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [savedBanks, setSavedBanks] = useState<BankAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPayoutsLoading, setIsPayoutsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  // Modal & Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [payoutForm, setPayoutForm] = useState({
    amount: 0,
    bankName: "",
    accountNumber: "",
    accountHolder: ""
  });

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        setIsLoading(true);
        const data = await FinanceService.getBusinessSummary();
        setSummary(data);
      } catch (err) {
        console.error("Finance fetch error:", err);
        setError("Không tải được dữ liệu tài chính. Vui lòng thử lại sau.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSummary();
  }, []);

  const fetchPayouts = async () => {
    try {
      setIsPayoutsLoading(true);
      const data = await FinanceService.getMyPayouts();
      setPayouts(data);
    } catch (err) {
      console.error("Payouts fetch error:", err);
    } finally {
      setIsPayoutsLoading(false);
    }
  };

  const fetchBanks = async () => {
    try {
      const data = await PartnerService.getBankAccounts();
      setSavedBanks(data);
      // Pre-select primary bank if available
      const primary = data.find(b => b.isPrimary);
      if (primary) {
        setPayoutForm(prev => ({
          ...prev,
          bankName: primary.bankName,
          accountNumber: primary.accountNumber,
          accountHolder: primary.accountHolder
        }));
      }
    } catch (err) {
      console.error("Banks fetch error:", err);
    }
  };

  useEffect(() => {
    fetchPayouts();
    fetchBanks();
  }, []);

  const handleSubmitPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payoutForm.amount <= 0 || payoutForm.amount > (summary?.availableBalance || 0)) {
      alert("Số tiền không hợp lệ. Số tiền phải lớn hơn 0 và không vượt quá số dư khả dụng.");
      return;
    }

    try {
      setIsSubmitting(true);
      await FinanceService.createPayoutRequest(payoutForm);
      setIsModalOpen(false);
      setPayoutForm({ amount: 0, bankName: "", accountNumber: "", accountHolder: "" });
      fetchPayouts(); // Refresh list
      // Optionally refresh summary if balance changes immediately (usually pending)
    } catch {
      alert("Gửi yêu cầu rút tiền thất bại. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'confirmed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700  ">
            <span className="size-1.5 rounded-full bg-green-500"></span>
            Đã xác nhận
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700  ">
            <span className="size-1.5 rounded-full bg-amber-500"></span>
            Chờ duyệt
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700  ">
            <span className="size-1.5 rounded-full bg-rose-500"></span>
            Đã hủy
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700  ">
            <span className="size-1.5 rounded-full bg-slate-400"></span>
            {(BOOKING_STATUS_LABEL as Record<string, string>)[status.toLowerCase()] ?? status}
          </span>
        );
    }
  };

  const getPayoutStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700  ">
            <span className="size-1.5 rounded-full bg-green-500"></span>
            Đã chuyển tiền
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700  ">
            <span className="size-1.5 rounded-full bg-amber-500"></span>
            Chờ xử lý
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700  ">
            <span className="size-1.5 rounded-full bg-rose-500"></span>
            Bị từ chối
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700  ">
            <span className="size-1.5 rounded-full bg-slate-400"></span>
            {status}
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 animate-pulse">Đang tải dữ liệu tài chính...</p>
      </div>
    );
  }

  return (
    <>
      <div className="max-w-6xl mx-auto">
        {/*  Header Section  */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-black text-slate-900  tracking-tight">Thanh toán & Doanh thu</h1>
            <p className="text-slate-500  mt-1">Theo dõi doanh thu và quản lý việc rút tiền.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/business/settings" className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold hover:bg-slate-50 transition-all">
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

        {/*  Metrics Cards  */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="size-10 rounded-lg bg-green-100  flex items-center justify-center text-green-600">
                <span className="material-symbols-outlined">trending_up</span>
              </div>
            </div>
            <p className="text-sm font-medium text-slate-500 ">Tổng doanh thu</p>
            <p className="text-3xl font-bold text-slate-900  mt-1 tracking-tight">
              {(summary?.totalEarnings || 0).toLocaleString("vi-VN")}
            </p>
          </div>

          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="size-10 rounded-lg bg-blue-100  flex items-center justify-center text-blue-600">
                <span className="material-symbols-outlined">hourglass_empty</span>
              </div>
            </div>
            <p className="text-sm font-medium text-slate-500 ">Đang chờ rút</p>
            <p className="text-3xl font-bold text-slate-900  mt-1 tracking-tight">
              {(summary?.pendingPayouts || 0).toLocaleString("vi-VN")}
            </p>
          </div>

          <div className="bg-primary p-6 rounded-xl border border-primary/20 shadow-xl shadow-primary/10 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-primary-foreground/80 text-white/80">Số dư khả dụng</p>
              <p className="text-3xl font-bold text-white mt-1 tracking-tight">
                {(summary?.availableBalance || 0).toLocaleString("vi-VN")}
              </p>
            </div>
            <button 
              onClick={() => {
                setPayoutForm({ ...payoutForm, amount: summary?.availableBalance || 0 });
                setIsModalOpen(true);
              }}
              className="mt-4 w-full py-2 bg-white text-primary rounded-lg text-sm font-bold hover:bg-slate-50 transition-all shadow-md"
            >
              Yêu cầu rút tiền
            </button>
          </div>
        </div>

        {/*  Transaction Table Section  */}
        <div className="bg-white  rounded-xl border border-slate-200  shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-200  flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-900 ">Lịch sử giao dịch</h2>
            <span className="text-xs text-slate-500">10 đơn gần nhất</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 ">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Ngày</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Mã đơn</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Khách hàng</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Phòng</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Số tiền</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 ">
                {summary?.recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      Chưa có giao dịch.
                    </td>
                  </tr>
                ) : (
                  summary?.recentTransactions
                    .slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)
                    .map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50  transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700 ">
                        {format(new Date(tx.date), "dd/MM/yyyy")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-primary">#BK-{tx.id.toString().padStart(5, '0')}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700 ">{tx.customerName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700 ">{tx.roomName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900  text-right">
                        {tx.amount.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {getStatusBadge(tx.status)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-4 bg-slate-50  border-t border-slate-200  flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">
              Hiển thị {Math.min((currentPage - 1) * ITEMS_PER_PAGE + 1, summary?.recentTransactions.length || 0)} - {Math.min(currentPage * ITEMS_PER_PAGE, summary?.recentTransactions.length || 0)} trong {summary?.recentTransactions.length || 0} giao dịch
            </p>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200  text-xs font-bold disabled:opacity-50 hover:bg-slate-100  transition-colors"
              >
                Trước
              </button>
              <button 
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil((summary?.recentTransactions.length || 0) / ITEMS_PER_PAGE)))}
                disabled={currentPage >= Math.ceil((summary?.recentTransactions.length || 0) / ITEMS_PER_PAGE)}
                className="px-3 py-1.5 rounded-lg border border-slate-200  text-xs font-bold hover:bg-slate-100  transition-colors disabled:opacity-50"
              >
                Sau
              </button>
            </div>
          </div>
        </div>

        {/* Payout History Section */}
        <div className="mt-12 bg-white  rounded-xl border border-slate-200  shadow-sm overflow-hidden mb-12">
          <div className="p-6 border-b border-slate-200 ">
            <h2 className="text-lg font-bold text-slate-900 ">Lịch sử rút tiền</h2>
            <p className="text-sm text-slate-500">Theo dõi các yêu cầu rút tiền và lần chuyển khoản.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 ">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Ngày yêu cầu</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Số tiền</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Tài khoản nhận</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Trạng thái</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Chứng từ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 ">
                {isPayoutsLoading ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">Đang tải lịch sử rút tiền...</td></tr>
                ) : payouts.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">Chưa có yêu cầu rút tiền.</td></tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50  transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700 ">
                        {p.createdAt ? format(new Date(p.createdAt), "dd/MM/yyyy HH:mm") : "—"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900 ">
                        {p.amount.toLocaleString("vi-VN")} VND
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600 ">
                        <div className="font-semibold">{p.bankName}</div>
                        <div className="text-xs">{p.accountNumber} - {p.accountHolder}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {getPayoutStatusBadge(p.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                        {p.proofImageUrl ? (
                          <button 
                            onClick={() => setPreviewImage(p.proofImageUrl || null)}
                            className="flex items-center gap-1 text-primary hover:underline font-bold"
                          >
                            <span className="material-symbols-outlined text-[18px]">visibility</span>
                            Xem chứng từ
                          </button>
                        ) : p.status === 'pending' ? (
                          <span className="italic text-slate-400">Đang chờ xử lý</span>
                        ) : (
                          <span className="italic text-slate-400">Không có chứng từ</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Số dư chi tiết: chỉ số liệu thật từ /finance/business */}
        <div className="mt-8 bg-white p-6 rounded-xl border border-slate-200">
          <h3 className="font-bold text-slate-900 mb-4">Chi tiết số dư</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Doanh thu từ đơn đã hoàn tất</span>
              <span className="font-bold">{(summary?.totalEarnings || 0).toLocaleString("vi-VN")} VND</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Sắp nhận (đơn đã xác nhận / đang lưu trú)</span>
              <span className="font-bold text-slate-700">{(summary?.upcomingEarnings || 0).toLocaleString("vi-VN")} VND</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Đang chờ rút</span>
              <span className="font-bold text-amber-600">{(summary?.pendingPayouts || 0).toLocaleString("vi-VN")} VND</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="font-bold text-slate-900">Có thể rút</span>
              <span className="font-bold text-green-600">{(summary?.availableBalance || 0).toLocaleString("vi-VN")} VND</span>
            </div>
            <p className="text-xs text-slate-400">Doanh thu của một đơn chỉ được cộng vào số dư khi khách đã trả phòng (đơn hoàn tất).</p>
          </div>
        </div>
</div>


      {/* Modal for Request Payout */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white  w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 ">
            <div className="p-6 border-b border-slate-100  flex justify-between items-center">
              <h3 className="text-xl font-black text-slate-900 ">Yêu cầu rút tiền</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600  transition-colors">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleSubmitPayout} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Số tiền muốn rút (VND)</label>
                <input 
                  type="number" 
                  required
                  value={payoutForm.amount}
                  onChange={(e) => setPayoutForm({ ...payoutForm, amount: Number(e.target.value) })}
                  className="w-full px-4 py-3 bg-slate-50  border border-slate-200  rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                  placeholder="Nhập số tiền..."
                />
                <p className="mt-1.5 text-xs text-slate-400">Rút tối đa: <span className="font-bold text-primary">{(summary?.availableBalance || 0).toLocaleString("vi-VN")} VND</span></p>
              </div>
              
              <div className="grid grid-cols-1 gap-4">
                {savedBanks.length > 0 ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Chọn tài khoản đã lưu</label>
                    <select 
                      className="w-full px-4 py-3 bg-slate-50  border border-slate-200  rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none mb-4"
                      onChange={(e) => {
                        const selected = savedBanks.find(b => b.id === Number(e.target.value));
                        if (selected) {
                          setPayoutForm({
                            ...payoutForm,
                            bankName: selected.bankName,
                            accountNumber: selected.accountNumber,
                            accountHolder: selected.accountHolder
                          });
                        }
                      }}
                    >
                      <option value="">-- Chọn tài khoản --</option>
                      {savedBanks.map(b => (
                        <option key={b.id} value={b.id}>{b.bankName} - {b.accountNumber} ({b.accountHolder})</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="p-4 bg-amber-50  border border-amber-200  rounded-xl mb-4">
                    <p className="text-xs text-amber-700 ">
                      Bạn chưa lưu tài khoản ngân hàng nào.
                      <Link href="/business/settings" className="ml-1 font-bold underline">Vào Cài đặt</Link> để thêm tài khoản, lần sau rút tiền nhanh hơn.
                    </p>
                  </div>
                )}

                <div className="p-4 border border-slate-200  rounded-xl bg-slate-50/50  space-y-3">
                  <p className="text-[10px] font-black uppercase text-slate-400 tracking-tighter">Tài khoản nhận tiền</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Ngân hàng</p>
                      <p className="text-sm font-bold">{payoutForm.bankName || '---'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Chủ tài khoản</p>
                      <p className="text-sm font-bold">{payoutForm.accountHolder || '---'}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Số tài khoản</p>
                    <p className="text-sm font-mono font-bold tracking-widest">{payoutForm.accountNumber || '---'}</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-3 rounded-xl border border-slate-200  text-sm font-bold text-slate-600  hover:bg-slate-50  transition-all"
                >
                  Hủy
                </button>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-[2] px-4 py-3 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2"
                >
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
      )}
      
      {/* Evidence Preview Modal */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-5xl w-full flex flex-col items-center">
            <button 
              className="absolute -top-12 right-0 text-white hover:text-slate-300 transition-colors flex items-center gap-2 font-bold"
              onClick={() => setPreviewImage(null)}
            >
              <span className="material-symbols-outlined">close</span>
              Đóng
            </button>
            <div className="bg-white p-1 rounded-2xl shadow-2xl">
              <img 
                src={previewImage} 
                alt="Chứng từ chuyển khoản" 
                className="max-h-[88vh] w-auto rounded-xl object-contain shadow-lg"
                onClick={(e) => e.stopPropagation()} 
              />
            </div>
            <div className="mt-4 px-8 py-2.5 bg-primary text-white rounded-full border border-white/20 text-sm font-black shadow-xl shadow-primary/30 ring-2 ring-white/20 animate-bounce-subtle">
              Chứng từ chuyển khoản
            </div>
          </div>
        </div>
      )}
    </>
  );
}

