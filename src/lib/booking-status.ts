import type { BookingStatus } from "@/types/api";

/** Nhãn và màu hiển thị cho từng trạng thái đơn — dùng chung cho mọi trang. */
export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Chờ thanh toán",
  confirmed: "Đã xác nhận",
  checked_in: "Đang lưu trú",
  completed: "Hoàn thành",
  cancelled: "Đã huỷ",
};

export const BOOKING_STATUS_CLASS: Record<BookingStatus, string> = {
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  confirmed: "bg-blue-100 text-blue-700 border-blue-200",
  checked_in: "bg-indigo-100 text-indigo-700 border-indigo-200",
  completed: "bg-green-100 text-green-700 border-green-200",
  cancelled: "bg-red-100 text-red-700 border-red-200",
};

/**
 * Chuẩn hoá trạng thái từ dữ liệu cũ ("Confirmed", "Hủy", ...) về một giá trị BookingStatus.
 * Backend mới đã trả chữ thường; hàm này giữ an toàn cho dữ liệu cũ.
 */
export function normalizeBookingStatus(status: string | null | undefined): BookingStatus {
  const s = (status ?? "").trim().toLowerCase();
  if (s === "hủy" || s === "huy" || s === "canceled") return "cancelled";
  if (s === "checked-in" || s === "checkedin") return "checked_in";
  if (s === "chờ xác nhận") return "pending";
  if (s in BOOKING_STATUS_LABEL) return s as BookingStatus;
  return "pending";
}
