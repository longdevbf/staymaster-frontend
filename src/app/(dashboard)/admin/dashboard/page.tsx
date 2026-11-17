"use client";

import { useEffect, useState } from "react";
import { FinanceService } from "@/services/finance.service";
import { AdminFinanceSummary } from "@/types/api";
import { format } from "date-fns";

export default function AdminDashboard() {
  const [summary, setSummary] = useState<AdminFinanceSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        setIsLoading(true);
        const data = await FinanceService.getAdminSummary();
        setSummary(data);
      } catch (err) {
        console.error("Admin dashboard fetch error:", err);
        setError("Không tải được dữ liệu tổng quan. Vui lòng thử lại sau.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSummary();
  }, []);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 animate-pulse">Đang tải số liệu...</p>
      </div>
    );
  }

  return (
    <>
      <div className="p-8 space-y-8">
        {/*  Page Title  */}
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">Tổng quan</h2>
            <p className="text-slate-500 ">Số liệu hoạt động của nền tảng StayMaster.</p>
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="p-2 bg-white  border border-slate-200  rounded-lg hover:bg-slate-50 transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px] text-slate-600 ">refresh</span>
          </button>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-600 p-4 rounded-xl flex items-center gap-3">
            <span className="material-symbols-outlined">error</span>
            <p>{error}</p>
          </div>
        )}

        {/*  KPI Cards  */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <span className="material-symbols-outlined text-6xl">payments</span>
            </div>
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-primary/10 rounded-lg text-primary">
                <span className="material-symbols-outlined">account_balance_wallet</span>
              </div>
            </div>
            <p className="text-slate-500  text-sm font-medium">Tổng doanh thu</p>
            <h3 className="text-2xl font-bold mt-1">{(summary?.totalRevenue || 0).toLocaleString("vi-VN")} VND</h3>
          </div>

          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <span className="material-symbols-outlined text-6xl">groups</span>
            </div>
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-blue-100  rounded-lg text-blue-600">
                <span className="material-symbols-outlined">person</span>
              </div>
            </div>
            <p className="text-slate-500  text-sm font-medium">Tổng người dùng</p>
            <h3 className="text-2xl font-bold mt-1">{(summary?.totalUsers || 0).toLocaleString("vi-VN")}</h3>
          </div>

          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <span className="material-symbols-outlined text-6xl">event</span>
            </div>
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-indigo-100  rounded-lg text-indigo-600">
                <span className="material-symbols-outlined">book_online</span>
              </div>
            </div>
            <p className="text-slate-500  text-sm font-medium">Tổng đơn đặt phòng</p>
            <h3 className="text-2xl font-bold mt-1">{(summary?.totalBookings || 0).toLocaleString("vi-VN")}</h3>
          </div>

          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <span className="material-symbols-outlined text-6xl">home</span>
            </div>
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-amber-100  rounded-lg text-amber-600">
                <span className="material-symbols-outlined">apartment</span>
              </div>
            </div>
            <p className="text-slate-500  text-sm font-medium">Cơ sở lưu trú</p>
            <h3 className="text-2xl font-bold mt-1">{(summary?.totalProperties || 0).toLocaleString("vi-VN")}</h3>
          </div>
        </div>

        {/*  Charts Section  */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h4 className="font-bold">Hoạt động gần đây</h4>
              <span className="text-xs font-bold text-primary">Giao dịch mới nhất</span>
            </div>
            <div className="space-y-4">
              {summary?.systemTransactions.slice(0, 5).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50  hover:bg-slate-100  transition-all">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${tx.status === 'confirmed' ? 'bg-green-100 text-green-600' : 'bg-amber-100 text-amber-600'}`}>
                      <span className="material-symbols-outlined text-[18px]">
                        {tx.status === 'confirmed' ? 'check_circle' : 'pending'}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-bold">{tx.customerName}</p>
                      <p className="text-[10px] text-slate-500">{tx.roomName}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{tx.amount.toLocaleString("vi-VN")} VND</p>
                    <p className="text-[10px] text-slate-500">{format(new Date(tx.date), "dd/MM, HH:mm")}</p>
                  </div>
                </div>
              ))}
              {summary?.systemTransactions.length === 0 && (
                <div className="py-12 text-center text-slate-500">Chưa có hoạt động nào.</div>
              )}
            </div>
          </div>

          <div className="bg-white  p-6 rounded-xl border border-slate-200  shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h4 className="font-bold">Tổng quan nền tảng</h4>
            </div>
            <div className="flex items-center justify-center py-4">
              <div className="grid grid-cols-2 gap-8 w-full">
                <div className="text-center p-6 bg-slate-50  rounded-2xl">
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Cơ sở lưu trú</p>
                  <p className="text-4xl font-black text-primary">{summary?.totalProperties || 0}</p>
                  <p className="text-[10px] text-slate-400 mt-1">Đang có trên hệ thống</p>
                </div>
                <div className="text-center p-6 bg-slate-50  rounded-2xl">
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Tỷ lệ xác nhận</p>
                  <p className="text-4xl font-black text-emerald-500">
                    {summary?.totalBookings ? Math.round((summary.systemTransactions.filter(t => t.status === 'confirmed').length / Math.max(summary.systemTransactions.length, 1)) * 100) : 0}%
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">Đơn đã xác nhận / đơn gần đây</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

