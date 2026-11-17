"use client";

import React, { useEffect, useState, use } from 'react';
import toast from 'react-hot-toast';
import { Room } from '@/types/api';
import { RoomService } from '@/services/room.service';
import { getImageUrl } from '@/lib/image-utils';
import { amenityDisplay } from '@/lib/amenities';
import { useAuth } from '@/hooks/useAuth';
import { InboxService } from '@/services/inbox.service';
import { openConversation } from '@/lib/chat-events';
import { ApiError } from '@/lib/api-client';


export default function RoomDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  const askHost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      window.location.href = '/login';
      return;
    }
    if (!question.trim()) return;
    setAsking(true);
    try {
      const res = await InboxService.ask(parseInt(id), question.trim());
      toast.success(res.message);
      setQuestion('');
      openConversation(res.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không gửi được câu hỏi');
    } finally {
      setAsking(false);
    }
  };
  const [bookingData, setBookingData] = useState({
    checkIn: '',
    checkOut: '',
    guests: 1
  });

  useEffect(() => {
    RoomService.getRoomById(parseInt(id))
      .then(setRoom)
      .catch(err => console.error("Failed to fetch room:", err))
      .finally(() => setLoading(false));
  }, [id]);

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Vui lòng đăng nhập để đặt phòng");
      window.location.href = '/login';
      return;
    }

    const { checkIn, checkOut, guests } = bookingData;
    if (!checkIn || !checkOut || new Date(checkIn) >= new Date(checkOut)) {
      toast.error("Vui lòng chọn ngày nhận phòng trước ngày trả phòng");
      return;
    }

    // Kiểm tra phòng còn trống trước khi sang trang thanh toán (SRS 2c)
    setChecking(true);
    try {
      const { unavailableRoomIds } = await RoomService.getAvailability(checkIn, checkOut);
      if (unavailableRoomIds.includes(room!.id)) {
        toast.error("Phòng đã kín trong khoảng ngày này, vui lòng chọn ngày khác");
        return;
      }
    } catch {
      // Không kiểm tra được thì vẫn cho đi tiếp; backend sẽ kiểm tra lại khi tạo đơn
    } finally {
      setChecking(false);
    }

    window.location.href = `/booking/payment?roomId=${room!.id}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`;
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full"></div></div>;
  if (!room) return <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 font-bold"><span className="material-symbols-outlined text-6xl mb-4">error</span>Không tìm thấy phòng.</div>;

  const totalNights = bookingData.checkIn && bookingData.checkOut 
    ? Math.ceil((new Date(bookingData.checkOut).getTime() - new Date(bookingData.checkIn).getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  const formatPrice = (price?: number) => {
    return (price || 0).toLocaleString("vi-VN") + " VND";
  };

  return (
    <main className="max-w-7xl mx-auto px-4 pt-8 pb-20 bg-white">
        <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black text-slate-900 mb-2 leading-tight">{room.name}</h1>
            <div className="flex items-center gap-4 text-sm font-bold text-slate-500">
                <div className="flex items-center gap-1"><span className="material-symbols-outlined text-sm text-primary">star</span> {room.rating ? room.rating.toFixed(1) : "Chưa có đánh giá"}</div>
                <div className="flex items-center gap-1 underline underline-offset-4 decoration-2 decoration-primary/30">{room.fullAddress || room.propertyLocation}</div>
            </div>
          </div>
          <div className="flex gap-2">
             <button className="p-3 rounded-2xl bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-2 font-bold text-sm">
                <span className="material-symbols-outlined text-lg">share</span> Chia sẻ
             </button>
             <button className="p-3 rounded-2xl bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-2 font-bold text-sm">
                <span className="material-symbols-outlined text-lg">favorite</span> Lưu lại
             </button>
          </div>
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 grid-rows-2 h-[300px] md:h-[500px] gap-3 rounded-3xl overflow-hidden mb-12 shadow-2xl shadow-indigo-500/10">
           <div className="md:col-span-2 md:row-span-2 overflow-hidden group">
              <img 
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 bg-slate-200" 
                src={getImageUrl(room.mainImageUrl) || "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1470&q=80"} 
                alt={room.name} 
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1470&q=80';
                }}
              />
           </div>
           {Array.from({ length: 4 }).map((_, i) => {
             // Chỉ ảnh thật của phòng (bỏ ảnh chính đã hiện ở ô lớn); thiếu ảnh thì để ô trống
             const thumbs = (room.imageUrls || []).filter(u => u !== room.mainImageUrl);
             const url = getImageUrl(thumbs[i]);
             return (
              <div key={i} className="hidden md:block overflow-hidden group bg-slate-100">
                {url ? (
                  <img
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    src={url}
                    alt={`Ảnh phòng ${i + 2}`}
                    onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <span className="material-symbols-outlined text-4xl">image</span>
                  </div>
                )}
              </div>
             );
           })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
           <div className="lg:col-span-2">
              <div className="flex flex-wrap gap-8 items-center py-8 border-b border-slate-100 mb-8">
                 <div className="flex flex-col gap-1">
                    <span className="material-symbols-outlined text-primary text-3xl">groups</span>
                    <span className="text-sm font-black text-slate-900 uppercase tracking-tighter">{room.capacity} Khách tối đa</span>
                 </div>
                 <div className="flex flex-col gap-1">
                    <span className="material-symbols-outlined text-primary text-3xl">king_bed</span>
                    <span className="text-sm font-black text-slate-900 uppercase tracking-tighter">{room.bedCount || 1} Giường</span>
                 </div>
                 <div className="flex flex-col gap-1">
                    <span className="material-symbols-outlined text-primary text-3xl">square_foot</span>
                    <span className="text-sm font-black text-slate-900 uppercase tracking-tighter">{room.area || 0} m² Diện tích</span>
                 </div>
                 <div className="flex flex-col gap-1">
                    <span className="material-symbols-outlined text-primary text-3xl">meeting_room</span>
                    <span className="text-sm font-black text-slate-900 uppercase tracking-tighter">{room.roomType || 'Standard'}</span>
                 </div>
              </div>

              <div className="prose max-w-none mb-12">
                 <h2 className="text-2xl font-black text-slate-900 mb-4">Thông tin chi tiết</h2>
                 <p className="text-slate-600 font-medium leading-relaxed mb-6 whitespace-pre-line">
                    {room.description || "Không có mô tả chi tiết cho không gian này."}
                 </p>
                 
                 {room.propertyDescription && (
                    <div className="mt-8 p-6 bg-slate-50 rounded-3xl border border-slate-100">
                      <h3 className="text-xl font-black text-slate-900 mb-3">Về chỗ nghỉ</h3>
                      <p className="text-slate-500 font-medium italic">&ldquo;{room.propertyDescription}&rdquo;</p>
                    </div>
                 )}
              </div>

              <div className="mb-12 border-t border-slate-100 pt-10">
                <h2 className="text-2xl font-black text-slate-900 mb-6">Tiện nghi chính</h2>
                {room.amenities && room.amenities.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-6">
                    {room.amenities.map(a => {
                      const { icon, label } = amenityDisplay(a);
                      return (
                        <div key={a.id} className="flex items-center gap-3 text-slate-700 font-bold">
                          <span className="material-symbols-outlined text-primary">{icon}</span> {label}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-slate-400 font-medium">Chủ nhà chưa cập nhật tiện nghi cho phòng này.</p>
                )}
              </div>

              <div className="mb-12 border-t border-slate-100 pt-10">
                <h2 className="text-2xl font-black text-slate-900 mb-2">Hỏi chủ nhà</h2>
                <p className="text-slate-500 font-medium mb-4">Chủ nhà trả lời ngay trong khung chat ở góc dưới màn hình (kèm email). Bạn cũng có thể hỏi trợ lý AI trước.</p>
                <form onSubmit={askHost} className="space-y-3">
                  <textarea
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    maxLength={2000}
                    rows={3}
                    placeholder={user ? "Ví dụ: Tôi có thể nhận phòng sớm lúc 10 giờ không?" : "Đăng nhập để gửi câu hỏi cho chủ nhà"}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                  <button
                    type="submit"
                    disabled={asking || (!!user && !question.trim())}
                    className="px-6 py-3 rounded-2xl bg-slate-900 text-white text-xs font-black uppercase tracking-widest disabled:opacity-40"
                  >
                    {!user ? 'Đăng nhập để hỏi' : asking ? 'Đang gửi...' : 'Gửi câu hỏi'}
                  </button>
                </form>
              </div>
           </div>

           {/* Booking Sidebar */}
           <div className="relative">
              <div className="sticky top-28 p-8 rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-indigo-500/10">
                 <div className="flex justify-between items-end mb-6">
                    <div>
                       <span className="text-2xl font-black text-slate-900">{formatPrice(room.basePrice)}</span>
                       <span className="text-slate-500 font-bold"> / đêm</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-bold text-slate-400 uppercase tracking-widest underline decoration-primary/50">
                       <span className="material-symbols-outlined text-xs text-primary">star</span> {room.rating ? room.rating.toFixed(1) : 'Chưa có đánh giá'}
                    </div>
                 </div>

                 <form onSubmit={handleBooking} className="space-y-4">
                    <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-200">
                       <div className="grid grid-cols-2 divide-x divide-slate-200">
                          <div className="p-3">
                             <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1">Ngày đến</label>
                             <input type="date" required className="block w-full bg-transparent text-sm font-bold focus:outline-none" value={bookingData.checkIn} onChange={e => setBookingData({...bookingData, checkIn: e.target.value})} />
                          </div>
                          <div className="p-3">
                             <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1">Ngày đi</label>
                             <input type="date" required className="block w-full bg-transparent text-sm font-bold focus:outline-none" value={bookingData.checkOut} onChange={e => setBookingData({...bookingData, checkOut: e.target.value})} />
                          </div>
                       </div>
                       <div className="p-3">
                          <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1">Số lượng khách</label>
                          <select className="block w-full bg-transparent text-sm font-bold focus:outline-none" value={bookingData.guests} onChange={e => setBookingData({...bookingData, guests: parseInt(e.target.value)})}>
                             {Array.from({length: room.capacity}).map((_, i) => <option key={i} value={i+1}>{i+1} người</option>)}
                          </select>
                       </div>
                    </div>

                    <button type="submit" disabled={checking} className="w-full py-4 bg-gradient-to-r from-primary to-blue-600 text-white rounded-2xl font-black uppercase text-sm tracking-widest hover:opacity-90 transition-opacity shadow-lg shadow-primary/25 disabled:opacity-50">
                       {checking ? 'ĐANG KIỂM TRA...' : 'ĐẶT PHÒNG NGAY'}
                    </button>
                 </form>

                 <p className="text-center text-slate-400 text-xs font-bold mt-4">Bạn chưa bị trừ tiền ngay lúc này</p>

                 {totalNights > 0 && (
                    <div className="mt-6 space-y-3 pt-6 border-t border-slate-100">
                       <div className="flex justify-between font-bold text-slate-600">
                          <span>{formatPrice(room.basePrice)} x {totalNights} đêm</span>
                          <span>{formatPrice(room.basePrice * totalNights)}</span>
                       </div>
                       <div className="flex justify-between font-bold text-slate-600">
                          <span>Phí dịch vụ</span>
                          <span>0 VND</span>
                       </div>
                       <div className="flex justify-between font-black text-lg pt-3 border-t border-slate-100 text-slate-900">
                          <span>Tổng cộng (tạm tính)</span>
                          <span>{formatPrice(room.basePrice * totalNights)}</span>
                       </div>
                    </div>
                 )}
              </div>
           </div>
        </div>
      </main>
  );
}
