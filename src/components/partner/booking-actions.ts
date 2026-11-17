"use client";

import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { formatVnd } from "@/lib/format";
import { confirmDialog, promptDialog } from "@/components/ui/dialog";
import { BookingService } from "@/services/booking.service";
import type { Booking } from "@/types/api";

/**
 * Thao tác của chủ nhà trên một đơn: hỏi xác nhận / lý do, gọi API, báo kết quả bằng toast
 * (hiện đúng thông báo lỗi của backend). Trả về true khi thành công để trang tải lại danh sách.
 */

function fail(err: unknown, fallback: string) {
  toast.error(err instanceof ApiError ? err.message : fallback);
  return false;
}

const guest = (b: Booking) => b.userName || "khách";

export async function checkInBooking(b: Booking): Promise<boolean> {
  try {
    await BookingService.checkIn(b.id);
    toast.success(`Đã check-in cho ${guest(b)}`);
    return true;
  } catch (err) {
    return fail(err, "Check-in thất bại, vui lòng thử lại");
  }
}

export async function checkOutBooking(b: Booking): Promise<boolean> {
  const ok = await confirmDialog({
    title: `Check-out cho ${guest(b)}?`,
    message: `Đơn #${b.id} sẽ hoàn tất.${b.partnerEarning ? ` Bạn nhận ${formatVnd(b.partnerEarning)} vào số dư.` : ""}`,
    confirmText: "Check-out",
  });
  if (!ok) return false;
  try {
    await BookingService.complete(b.id);
    toast.success("Đã check-out. Tiền đã cộng vào số dư của bạn.");
    return true;
  } catch (err) {
    return fail(err, "Check-out thất bại, vui lòng thử lại");
  }
}

export async function confirmPendingBooking(b: Booking): Promise<boolean> {
  const ok = await confirmDialog({
    title: `Xác nhận đơn #${b.id}?`,
    message:
      "Đơn đang chờ khách chuyển khoản; hệ thống tự xác nhận khi nhận được tiền. Chỉ xác nhận tay khi bạn chắc chắn khách đã thanh toán.",
    confirmText: "Xác nhận đơn",
  });
  if (!ok) return false;
  try {
    await BookingService.confirmBooking(b.id);
    toast.success("Đã xác nhận đơn");
    return true;
  } catch (err) {
    return fail(err, "Xác nhận thất bại, vui lòng thử lại");
  }
}

/** Huỷ / từ chối đơn với lý do tuỳ chọn (khách thấy lý do này) */
export async function cancelBooking(b: Booking, verb: "Huỷ" | "Từ chối" = "Huỷ"): Promise<boolean> {
  const reason = await promptDialog({
    title: `${verb} đơn #${b.id} của ${guest(b)}?`,
    message: "Khách sẽ nhận thông báo kèm lý do bạn ghi.",
    label: "Lý do (không bắt buộc)",
    placeholder: "VD: Phòng đang sửa chữa ngày này",
    multiline: true,
    maxLength: 500,
    confirmText: `${verb} đơn`,
    cancelText: "Quay lại",
    danger: true,
  });
  if (reason === null) return false;
  try {
    await BookingService.cancelBooking(b.id, reason || undefined);
    toast.success(verb === "Từ chối" ? "Đã từ chối đơn" : "Đã huỷ đơn");
    return true;
  } catch (err) {
    return fail(err, `${verb} đơn thất bại, vui lòng thử lại`);
  }
}
