import type { Room } from "@/types/api";

export type RoomState = "visible" | "pending" | "rejected" | "hidden";

export const ROOM_STATE_LABEL: Record<RoomState, string> = {
  visible: "Đang hiển thị",
  pending: "Chờ duyệt",
  rejected: "Bị từ chối",
  hidden: "Đã ẩn",
};

export const ROOM_STATE_CLASS: Record<RoomState, string> = {
  visible: "bg-green-100 text-green-700 border-green-200",
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
  hidden: "bg-slate-100 text-slate-600 border-slate-200",
};

/** Trạng thái phòng theo cách chủ nhà hiểu: đang hiển thị / chờ duyệt / bị từ chối / đã ẩn */
export function roomState(room: Pick<Room, "status" | "isApproved">): RoomState {
  const s = (room.status ?? "").toLowerCase();
  if (s === "rejected") return "rejected";
  if (s === "hidden") return "hidden";
  if (s === "pending") return "pending";
  return room.isApproved ? "visible" : "pending";
}
