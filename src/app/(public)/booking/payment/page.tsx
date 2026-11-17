"use client";

import React, { useEffect, useState, Suspense } from 'react';
import toast from 'react-hot-toast';
import { useSearchParams, useRouter } from 'next/navigation';
import { Room, CreateBookingRequest } from '@/types/api';
import { RoomService } from '@/services/room.service';
import { BookingService } from '@/services/booking.service';
import { PaymentService, BankInfo } from '@/services/payment.service';
import { useAuth } from '@/hooks/useAuth';
import { getImageUrl } from '@/lib/image-utils';
import { ApiError } from '@/lib/api-client';
import { normalizeBookingStatus } from '@/lib/booking-status';

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1566073771259-6a8506099945?ixlib=rb-4.0.3&auto=format&fit=crop&w=1470&q=80";
// Phải khớp với SERVICE_FEE_RATE / TAX_RATE ở backend (BookingService)
const SERVICE_FEE_RATE = 0.1;
const TAX_RATE = 0.05;

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString('vi-VN') : '-';
}

function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const [room, setRoom] = useState<Room | null>(null);
  const [bank, setBank] = useState<BankInfo | null>(null);
  const [bankError, setBankError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [createdBookingId, setCreatedBookingId] = useState<number | null>(null);
  // Số tiền cần chuyển do backend tính khi tạo đơn
  const [amountDue, setAmountDue] = useState<number | null>(null);
  const [isPaid, setIsPaid] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);

  const roomId = searchParams.get('roomId');
  const checkIn = searchParams.get('checkIn');
  const checkOut = searchParams.get('checkOut');
  const guests = searchParams.get('guests') || '1';

  useEffect(() => {
    if (!roomId) {
      router.push('/discovery');
      return;
    }
    Promise.all([
      RoomService.getRoomById(parseInt(roomId)).then(setRoom).catch(err => console.error("Failed to fetch room:", err)),
      PaymentService.getBankInfo().then(setBank).catch(() => setBankError(true)),
    ]).finally(() => setLoading(false));
  }, [roomId, router]);

  // Hỏi trạng thái thanh toán mỗi 3 giây cho tới khi SePay xác nhận
  useEffect(() => {
    if (!createdBookingId || isPaid) return;
    const interval = setInterval(async () => {
      try {
        // Backend hỏi SePay rồi trả về trạng thái mới nhất của đơn
        const booking = await BookingService.syncPayment(createdBookingId);
        if (normalizeBookingStatus(booking.status) === 'confirmed') {
          setIsPaid(true);
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [createdBookingId, isPaid]);

  const nights = checkIn && checkOut
    ? Math.ceil((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24))
    : 0;
  const basePrice = room ? room.basePrice : 0;
  const subtotal = basePrice * nights;
  const serviceFee = Math.round(subtotal * SERVICE_FEE_RATE);
  const taxes = Math.round(subtotal * TAX_RATE);
  const total = subtotal + serviceFee + taxes;

  const handleConfirm = async () => {
    if (!user) {
      toast.error("Vui lòng đăng nhập để đặt phòng");
      router.push('/login');
      return;
    }

    setSubmitting(true);
    try {
      const req: CreateBookingRequest = {
        roomId: parseInt(roomId!),
        checkIn: checkIn!,
        checkOut: checkOut!,
        guestCount: parseInt(guests),
        isDeposit: false,
      };
      const res = await BookingService.createBooking(req);
      setCreatedBookingId(res.id);
      setAmountDue(res.deposit ?? res.totalPrice);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không đặt được phòng, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 ">
      <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full"></div>
    </div>
  );

  if (!room) return <div className="p-20 text-center font-bold">Không tìm thấy phòng.</div>;

  const transferContent = `BK${createdBookingId}`;
  const qrUrl = bank
    ? `https://qr.sepay.vn/img?acc=${encodeURIComponent(bank.accountNumber)}&bank=${encodeURIComponent(bank.bankId)}&amount=${amountDue ?? total}&des=${transferContent}`
    : "";

  return (
    <main className="flex flex-1 justify-center py-8 px-4 md:px-10">
      <div className="max-w-[1100px] w-full flex flex-col md:flex-row gap-8">
        {/* Thông tin đặt phòng */}
        <div className="flex-1 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-primary text-sm font-semibold uppercase tracking-wider">
              <span className="material-symbols-outlined text-sm">lock</span> Thanh toán an toàn
            </div>
            <h1 className="text-slate-900  text-4xl font-black leading-tight tracking-tight">Xác nhận và thanh toán</h1>
            <p className="text-slate-500  text-base">Chỉ còn một bước nữa để đặt phòng tại {room.propertyName || "cơ sở lưu trú"}.</p>
          </div>

          <div className="bg-white  border border-slate-200  rounded-xl p-6 shadow-sm">
            <div className="flex gap-4 items-start mb-6">
              <div className="w-24 h-24 rounded-lg overflow-hidden flex-shrink-0">
                <img
                  alt={room.name}
                  className="w-full h-full object-cover bg-slate-100"
                  src={getImageUrl(room.mainImageUrl) || FALLBACK_IMAGE}
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMAGE; }}
                />
              </div>
              <div>
                <h3 className="font-bold text-lg text-slate-900  leading-tight">{room.name}</h3>
                <p className="text-slate-500  text-sm flex items-center gap-1 mt-1">
                  <span className="material-symbols-outlined text-sm">location_on</span> {room.fullAddress || room.propertyLocation}
                </p>
                <div className="flex items-center gap-1 mt-2">
                  <span className="material-symbols-outlined text-yellow-500 text-sm">star</span>
                  <span className="text-sm font-bold text-slate-800 ">{room.rating ? room.rating.toFixed(1) : "Chưa có đánh giá"}</span>
                </div>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-100  pt-6">
              <h4 className="font-bold text-slate-900  uppercase text-xs tracking-widest mb-4">Chi tiết chuyến đi</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-8">
                <div>
                  <p className="text-slate-500  text-xs font-semibold mb-1">NGÀY</p>
                  <p className="text-slate-900  text-sm font-bold">{formatDate(checkIn)} – {formatDate(checkOut)}</p>
                </div>
                <div>
                  <p className="text-slate-500  text-xs font-semibold mb-1">SỐ KHÁCH</p>
                  <p className="text-slate-900  text-sm font-bold">{guests} khách</p>
                </div>
                <div>
                  <p className="text-slate-500  text-xs font-semibold mb-1">SỐ ĐÊM</p>
                  <p className="text-slate-900  text-sm font-bold">{nights} đêm</p>
                </div>
                <div>
                  <p className="text-slate-500  text-xs font-semibold mb-1">LOẠI PHÒNG</p>
                  <p className="text-slate-900  text-sm font-bold uppercase tracking-tighter">{room.roomType || 'Standard'}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-4 p-4 bg-primary/5  rounded-xl border border-primary/20">
            <span className="material-symbols-outlined text-primary">info</span>
            <div>
              <h4 className="font-bold text-slate-900  text-sm">Đơn được xác nhận tự động</h4>
              <p className="text-xs text-slate-600  mt-1 leading-relaxed">
                Sau khi chuyển khoản đúng số tiền và nội dung, đơn tự chuyển sang &quot;Đã xác nhận&quot; và bạn nhận email xác nhận.
                Đơn chưa thanh toán có thể huỷ trong mục &quot;Đơn đặt phòng của tôi&quot;.
              </p>
            </div>
          </div>
        </div>

        {/* Giá và thanh toán */}
        <div className="w-full md:w-[420px] shrink-0">
          <div className="bg-white  border border-slate-200  rounded-xl shadow-xl overflow-hidden sticky top-24">
            <div className="p-6 border-b border-slate-100 ">
              <h3 className="text-xl font-bold text-slate-900 ">Chi tiết giá</h3>
              <div className="mt-4 space-y-3">
                <div className="flex justify-between text-slate-600  font-medium">
                  <span>{basePrice.toLocaleString("vi-VN")} × {nights} đêm</span>
                  <span>{subtotal.toLocaleString("vi-VN")} VND</span>
                </div>
                <div className="flex justify-between text-slate-600  font-medium">
                  <span>Phí dịch vụ StayMaster (10%)</span>
                  <span>{serviceFee.toLocaleString("vi-VN")} VND</span>
                </div>
                <div className="flex justify-between text-slate-600  font-medium">
                  <span>Thuế (5%)</span>
                  <span>{taxes.toLocaleString("vi-VN")} VND</span>
                </div>
                <div className="pt-4 mt-2 border-t border-slate-100  flex justify-between items-center">
                  <span className="text-lg font-bold text-slate-900 ">Tổng cộng</span>
                  <span className="text-2xl font-black text-slate-900 ">{total.toLocaleString("vi-VN")} VND</span>
                </div>
              </div>
            </div>

            <div className="p-6">
              <h3 className="text-lg font-bold text-slate-900  flex items-center gap-2 mb-4">
                <span className="material-symbols-outlined">qr_code_2</span> Chuyển khoản qua VietQR
              </h3>

              {bankError || !bank ? (
                <div className="p-4 bg-amber-50 text-amber-800 rounded-xl text-sm">
                  Hệ thống chưa cấu hình tài khoản nhận tiền nên chưa thể thanh toán. Vui lòng thử lại sau hoặc liên hệ StayMaster.
                </div>
              ) : createdBookingId ? (
                isPaid ? (
                  <div className="py-10 text-center">
                    <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                      <span className="material-symbols-outlined text-4xl">check_circle</span>
                    </div>
                    <h4 className="font-bold text-xl text-slate-900 ">Đã nhận thanh toán!</h4>
                    <p className="text-sm text-slate-500 mt-2">Đơn đặt phòng của bạn đã được xác nhận.</p>
                    <div className="mt-8 flex flex-col gap-3">
                      <button
                        onClick={() => setShowInvoice(true)}
                        className="w-full flex items-center justify-center gap-2 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg"
                      >
                        <span className="material-symbols-outlined">description</span> Xem biên nhận thanh toán
                      </button>
                      <button
                        onClick={() => router.push('/my-bookings')}
                        className="w-full py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                      >
                        Đến &quot;Đơn đặt phòng của tôi&quot;
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <div className="mb-4 bg-white p-4 rounded-3xl shadow-lg border-4 border-primary/20">
                      <img src={qrUrl} alt="Mã VietQR" className="w-48 h-48 rounded-xl" />
                    </div>
                    <h4 className="font-bold text-slate-900 ">Quét mã bằng ứng dụng ngân hàng</h4>
                    <div className="bg-slate-100  p-4 rounded-2xl w-full mt-4 space-y-2 text-left">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Ngân hàng</span>
                        <span className="text-xs font-black text-slate-900 ">{bank.bankId}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Số tài khoản</span>
                        <span className="text-xs font-black text-slate-900 ">{bank.accountNumber}</span>
                      </div>
                      {bank.accountName && (
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] text-slate-400 font-bold uppercase">Chủ tài khoản</span>
                          <span className="text-xs font-black text-slate-900 ">{bank.accountName}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Số tiền</span>
                        <span className="text-sm font-black text-primary">{(amountDue ?? total).toLocaleString("vi-VN")} VND</span>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-slate-200 ">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Nội dung</span>
                        <span className="text-xs font-black text-slate-900  bg-yellow-100  px-2 py-0.5 rounded">{transferContent}</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-4 flex items-center gap-1 justify-center">
                      <span className="material-symbols-outlined text-xs animate-spin">sync</span>
                      Đang chờ giao dịch… Giữ nguyên nội dung chuyển khoản để đơn được xác nhận tự động.
                    </p>
                  </div>
                )
              ) : (
                <div className="w-full">
                  <div className="bg-slate-50  p-6 rounded-2xl mb-6 border border-dashed border-slate-300 text-center">
                    <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">qr_code_scanner</span>
                    <p className="text-sm text-slate-500">Bấm nút dưới để tạo đơn và nhận mã VietQR riêng cho đơn của bạn.</p>
                  </div>
                  <button
                    onClick={handleConfirm}
                    disabled={submitting}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-black py-4 px-6 rounded-2xl transition-all shadow-xl shadow-primary/20 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {submitting ? 'Đang tạo đơn...' : 'Đặt phòng và lấy mã QR'} <span className="material-symbols-outlined">qr_code</span>
                  </button>
                </div>
              )}

              <p className="text-[10px] text-slate-400 text-center leading-relaxed mt-6">
                Khi đặt phòng, bạn đồng ý với điều khoản sử dụng và chính sách huỷ phòng của StayMaster.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Biên nhận thanh toán (hoá đơn PDF đầy đủ có trong "Đơn đặt phòng của tôi" sau chuyến đi) */}
      {showInvoice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8 bg-black/60 backdrop-blur-md print:bg-white print:p-0">
          <div className="bg-white  w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-full print:shadow-none print:max-h-none print:w-full">
            <div className="p-6 border-b border-slate-100  flex justify-between items-center print:hidden">
              <h3 className="font-black text-slate-900  uppercase tracking-tighter">Biên nhận thanh toán</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="h-10 px-4 bg-primary text-white rounded-xl font-bold text-sm flex items-center gap-2 shadow-lg shadow-primary/20"
                >
                  <span className="material-symbols-outlined text-lg">print</span> In / Lưu PDF
                </button>
                <button
                  onClick={() => setShowInvoice(false)}
                  className="h-10 w-10 bg-slate-100  text-slate-500 rounded-xl flex items-center justify-center hover:bg-slate-200 transition-all font-bold"
                  aria-label="Đóng"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-10 print:p-0 print:overflow-visible bg-white text-slate-900">
              <div className="print-content space-y-10">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-2xl font-black text-primary tracking-tighter mb-1">STAYMASTER</div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">Biên nhận thanh toán</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black uppercase text-green-600 border-2 border-green-600 px-3 py-1 rounded-lg inline-block">Đã thanh toán</div>
                    <p className="text-[10px] text-slate-400 mt-2 font-bold uppercase">Đơn #{createdBookingId}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-10 pt-10 border-t border-slate-100">
                  <div className="space-y-4">
                    <section>
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Khách hàng</h4>
                      <p className="text-sm font-bold">{user?.fullName}</p>
                      <p className="text-xs text-slate-500">{user?.email}</p>
                    </section>
                    <section>
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Cơ sở lưu trú</h4>
                      <p className="text-sm font-bold text-primary">{room.propertyName}</p>
                      <p className="text-xs text-slate-500">{room.fullAddress || room.propertyLocation}</p>
                    </section>
                  </div>
                  <div className="space-y-4 bg-slate-50 p-6 rounded-2xl">
                    <div>
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Ngày lưu trú</h4>
                      <p className="text-xs font-bold">{formatDate(checkIn)} – {formatDate(checkOut)}</p>
                      <p className="text-[10px] font-bold text-primary uppercase">{nights} đêm • {guests} khách</p>
                    </div>
                    <div>
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Phòng</h4>
                      <p className="text-xs font-bold uppercase tracking-tighter">{room.name}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-10">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Chi tiết thanh toán</h4>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b-2 border-slate-900">
                        <th className="text-left py-3 font-black">Mô tả</th>
                        <th className="text-right py-3 font-black">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 leading-8">
                      <tr>
                        <td className="py-4">
                          <span className="font-bold">Tiền thuê phòng</span>
                          <div className="text-[10px] text-slate-400 leading-tight">{basePrice.toLocaleString("vi-VN")} VND × {nights} đêm</div>
                        </td>
                        <td className="py-4 text-right font-bold">{subtotal.toLocaleString("vi-VN")} VND</td>
                      </tr>
                      <tr>
                        <td className="py-4 text-slate-500">Phí dịch vụ StayMaster (10%)</td>
                        <td className="py-4 text-right text-slate-500">{serviceFee.toLocaleString("vi-VN")} VND</td>
                      </tr>
                      <tr>
                        <td className="py-4 text-slate-500">Thuế (5%)</td>
                        <td className="py-4 text-right text-slate-500">{taxes.toLocaleString("vi-VN")} VND</td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-900">
                        <td className="py-6 text-lg font-black uppercase tracking-tighter">Đã thanh toán</td>
                        <td className="py-6 text-right text-2xl font-black text-primary">{(amountDue ?? total).toLocaleString("vi-VN")} VND</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <p className="pt-10 border-t border-dashed border-slate-200 text-[9px] text-slate-400 text-center uppercase tracking-widest font-bold">
                  Hoá đơn PDF đầy đủ có trong &quot;Đơn đặt phòng của tôi&quot; sau khi kết thúc chuyến đi.
                </p>
              </div>
            </div>
          </div>
          <style jsx global>{`
            @media print {
              body * { visibility: hidden; }
              .print-content, .print-content * { visibility: visible; }
              .print-content { position: absolute; left: 0; top: 0; width: 100%; padding: 2cm; }
            }
          `}</style>
        </div>
      )}
    </main>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full"></div></div>}>
      <PaymentContent />
    </Suspense>
  );
}
