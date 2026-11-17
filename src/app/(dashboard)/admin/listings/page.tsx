"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { RoomService } from "@/services/room.service";
import { Room } from "@/types/api";
import { getImageUrl } from "@/lib/image-utils";


type ListingState = "pending" | "approved" | "hidden" | "rejected";

function listingState(room: Room): ListingState {
  const status = room.status?.toLowerCase();
  if (status === "hidden") return "hidden";
  if (status === "rejected") return "rejected";
  return room.isApproved ? "approved" : "pending";
}

const STATE_BADGE: Record<ListingState, { label: string; className: string }> = {
  pending: { label: "Chờ duyệt", className: "bg-yellow-100 text-yellow-800" },
  approved: { label: "Đang hiển thị", className: "bg-green-100 text-green-800" },
  hidden: { label: "Đã ẩn", className: "bg-slate-200 text-slate-700" },
  rejected: { label: "Bị từ chối", className: "bg-red-100 text-red-800" },
};

export default function AdminListings() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRooms = useCallback(async () => {
    try {
      const data = await RoomService.getAdminRooms();
      setRooms(data || []);
    } catch (error) {
      console.error("Failed to fetch rooms:", error);
      toast.error("Không tải được danh sách phòng");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const act = async (question: string, call: () => Promise<unknown>, done: string) => {
    if (!window.confirm(question)) return;
    try {
      await call();
      toast.success(done);
      await loadRooms();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Thao tác thất bại");
    }
  };

  const handleApprove = (id: number) => act("Duyệt phòng này?", () => RoomService.approveRoom(id), "Đã duyệt phòng");
  const handleReject = (id: number) => act("Từ chối phòng này?", () => RoomService.rejectRoom(id), "Đã từ chối phòng");
  const handleHide = (id: number) => act("Ẩn phòng khỏi trang tìm kiếm?", () => RoomService.hideRoom(id), "Đã ẩn phòng");
  const handleShow = (id: number) => act("Hiển thị lại phòng này?", () => RoomService.showRoom(id), "Đã hiển thị lại phòng");
  const handleDelete = (id: number) =>
    act("Xóa vĩnh viễn phòng này? Phòng đã có đơn đặt sẽ được ẩn thay vì xóa.", () => RoomService.deleteRoom(id), "Đã xóa phòng");

  return (
    <section className="flex-1 p-4 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 ">Quản lý phòng</h1>
          <p className="text-slate-500 ">Duyệt, ẩn hoặc xóa phòng của các đối tác.</p>
        </div>
      </div>

      <div className="bg-white  rounded-xl border border-slate-200  shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50  border-b border-slate-200 ">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 ">Phòng</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 ">Thông tin</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 ">Trạng thái</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500  text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 ">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-slate-500">Đang tải danh sách phòng...</td>
                </tr>
              ) : rooms.length === 0  ? (
                <tr>
                  <td colSpan={4 } className="px-6 py-10 text-center text-slate-500">Chưa có phòng nào.</td>
                </tr>
              ) : (
                rooms.map(room => {
                  const state = listingState(room);
                  return (
                  <tr key={room.id} className="hover:bg-slate-50  transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="h-16 w-16 rounded-lg bg-slate-200  overflow-hidden flex-shrink-0">
                          {room.mainImageUrl || (room.imageUrls && room.imageUrls.length > 0) ? (
                            <img 
                              src={getImageUrl(room.mainImageUrl || room.imageUrls?.[0]) || ""} 
                              alt={room.name} 
                              className="w-full h-full object-cover" 
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1470&q=80";
                              }}
                            />
                          ) : (

                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <span className="material-symbols-outlined">image</span>
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 ">{room.name}</p>
                          <p className="text-xs text-slate-500 ">{room.roomCode}</p>
                          <p className="text-xs text-blue-600 ">{room.propertyName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900 ">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(room.basePrice)}</p>
                      <p className="text-sm text-slate-500">Tối đa {room.capacity} khách | {room.bedCount} giường</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATE_BADGE[state].className}`}>
                        {STATE_BADGE[state].label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        {(state === "pending" || state === "rejected") && (
                          <button onClick={() => handleApprove(room.id)} className="p-2 text-green-600 hover:bg-green-50 rounded transition-colors" title="Duyệt">
                            <span className="material-symbols-outlined text-[20px]">check_circle</span>
                          </button>
                        )}
                        {state === "pending" && (
                          <button onClick={() => handleReject(room.id)} className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors" title="Từ chối">
                            <span className="material-symbols-outlined text-[20px]">cancel</span>
                          </button>
                        )}
                        {state === "approved" && (
                          <button onClick={() => handleHide(room.id)} className="p-2 text-orange-600 hover:bg-orange-50 rounded transition-colors" title="Ẩn">
                            <span className="material-symbols-outlined text-[20px]">visibility_off</span>
                          </button>
                        )}
                        {state === "hidden" && (
                          <button onClick={() => handleShow(room.id)} className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Hiển thị lại">
                            <span className="material-symbols-outlined text-[20px]">visibility</span>
                          </button>
                        )}
                        <button 
                          onClick={() => handleDelete(room.id)}
                          className="p-2 text-slate-400 hover:text-red-500 transition-colors" 
                          title="Xóa vĩnh viễn"
                        >
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

