"use client";

import type { Booking } from "@/types/api";
import { formatDate, formatDateTime, formatVnd } from "@/lib/format";
import { BOOKING_STATUS_CLASS, BOOKING_STATUS_LABEL, normalizeBookingStatus } from "@/lib/booking-status";
import { StarRating } from "@/components/ui/StarRating";
import { Avatar, InfoRow, SectionTitle, SidePanel, Spinner } from "@/components/admin/AdminUi";

export function BookingStatusBadge({ status }: { status: string }) {
  const s = normalizeBookingStatus(status);
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap ${BOOKING_STATUS_CLASS[s]}`}>
      {BOOKING_STATUS_LABEL[s]}
    </span>
  );
}

/** Chi tiết một đơn cho admin: khách, phòng, ngày ở, tiền, và các thao tác huỷ / tải hoá đơn. */
export function BookingDetail({ booking, onClose, onCancel, onInvoice, busy }: {
  booking: Booking;
  onClose: () => void;
  onCancel: () => void;
  onInvoice: () => void;
  busy: boolean;
}) {
  const b = booking;
  const status = normalizeBookingStatus(b.status);
  const serviceFee = b.serviceFee ?? 0;
  const tax = b.tax ?? 0;
  const cleaning = b.cleaningFee ?? 0;
  const roomTotal = b.totalPrice - serviceFee - tax - cleaning;
  const canCancel = status === "pending" || status === "confirmed";
  const btn = "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50";

  return (
    <SidePanel
      onClose={onClose}
      title={`Đơn #${b.id}`}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          <BookingStatusBadge status={b.status} />
          {b.createdAt && <span>Đặt lúc {formatDateTime(b.createdAt)}</span>}
        </span>
      }
      footer={
        canCancel || status === "completed" ? (
          <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
            {status === "completed" && (
              <button type="button" onClick={onInvoice} disabled={busy} className={`${btn} bg-slate-900 text-white hover:bg-black`}>
                {busy ? <Spinner /> : <span className="material-symbols-outlined text-[18px]">download</span>}
                Tải hoá đơn
              </button>
            )}
            {canCancel && (
              <button type="button" onClick={onCancel} disabled={busy} className={`${btn} border border-rose-200 bg-white text-rose-700 hover:bg-rose-50`}>
                {busy ? <Spinner /> : <span className="material-symbols-outlined text-[18px]">cancel</span>}
                Huỷ đơn
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      {status === "pending" && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100 text-sm text-amber-900 flex gap-3">
          <span className="material-symbols-outlined text-amber-600">schedule</span>
          <p>
            Đang chờ khách chuyển khoản (nội dung <b>BK{b.id}</b>).
            {b.paymentDeadline
              ? <> Phòng được giữ đến <b>{formatDateTime(b.paymentDeadline)}</b>; quá giờ đơn tự huỷ.</>
              : " Quá thời gian giữ phòng đơn sẽ tự huỷ."}
          </p>
        </div>
      )}
      {status === "confirmed" && (
        <p className="p-3 rounded-2xl bg-blue-50 text-sm text-blue-900">
          Khách đã thanh toán. Nếu huỷ đơn này, hãy hoàn tiền cho khách.
        </p>
      )}

      <div>
        <SectionTitle icon="person">Khách</SectionTitle>
        <div className="flex items-center gap-3 mb-2">
          <Avatar name={b.userName} src={b.userAvatar} />
          <div className="min-w-0">
            <p className="font-bold text-slate-900">{b.userName}</p>
            <p className="text-xs text-slate-500">{b.guestCount ? `${b.guestCount} khách` : "Chưa ghi số khách"}</p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          <InfoRow label="Điện thoại">
            {b.userPhone ? <a className="text-primary hover:underline" href={`tel:${b.userPhone}`}>{b.userPhone}</a> : "—"}
          </InfoRow>
          <InfoRow label="Email">
            {b.userEmail ? <a className="text-primary hover:underline break-all" href={`mailto:${b.userEmail}`}>{b.userEmail}</a> : "—"}
          </InfoRow>
        </div>
        {b.note && (
          <p className="mt-2 p-3 rounded-xl bg-slate-50 text-sm text-slate-700 whitespace-pre-line">
            <span className="block text-xs font-bold text-slate-500 mb-1">Ghi chú của khách</span>
            {b.note}
          </p>
        )}
      </div>

      <div>
        <SectionTitle icon="hotel">Phòng và ngày ở</SectionTitle>
        <div className="divide-y divide-slate-100">
          <InfoRow label="Phòng">
            <a href={`/rooms/${b.roomId}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">{b.roomName}</a>
            {b.roomCode && <span className="text-slate-400"> · {b.roomCode}</span>}
          </InfoRow>
          <InfoRow label="Cơ sở">{b.propertyName ?? "—"}</InfoRow>
          {b.propertyAddress && <InfoRow label="Địa chỉ">{b.propertyAddress}</InfoRow>}
          <InfoRow label="Chủ nhà">
            {b.hostName ?? "—"}
            {b.hostPhone && <> · <a className="text-primary hover:underline" href={`tel:${b.hostPhone}`}>{b.hostPhone}</a></>}
          </InfoRow>
          <InfoRow label="Nhận phòng">{formatDate(b.checkIn)}{b.checkInTime ? ` từ ${b.checkInTime}` : ""}</InfoRow>
          <InfoRow label="Trả phòng">{formatDate(b.checkOut)}{b.checkOutTime ? ` trước ${b.checkOutTime}` : ""}</InfoRow>
          <InfoRow label="Số đêm">{b.nights} đêm</InfoRow>
        </div>
      </div>

      <div>
        <SectionTitle icon="payments">Tiền</SectionTitle>
        <div className="rounded-2xl border border-slate-200 px-4 py-2 divide-y divide-slate-100">
          <InfoRow label={`Tiền phòng (${b.nights} đêm)`}>{formatVnd(roomTotal)}</InfoRow>
          <InfoRow label="Giá thường mỗi đêm">{formatVnd(b.pricePerNight)}</InfoRow>
          {cleaning > 0 && <InfoRow label="Phí dọn phòng">{formatVnd(cleaning)}</InfoRow>}
          <InfoRow label="Phí dịch vụ StayMaster">{formatVnd(serviceFee)}</InfoRow>
          <InfoRow label="Thuế">{formatVnd(tax)}</InfoRow>
          <div className="flex items-center justify-between gap-4 py-2.5">
            <span className="font-bold text-slate-900">Khách trả</span>
            <span className="text-lg font-black text-slate-900">{formatVnd(b.totalPrice)}</span>
          </div>
          {b.deposit != null && b.deposit > 0 && b.deposit < b.totalPrice && (
            <InfoRow label="Tiền cọc">{formatVnd(b.deposit)}</InfoRow>
          )}
          <InfoRow label={status === "completed" ? "Chủ nhà đã nhận" : "Chủ nhà nhận khi khách trả phòng"}>
            <span className="text-emerald-700 font-bold">{b.partnerEarning != null ? formatVnd(b.partnerEarning) : "—"}</span>
          </InfoRow>
        </div>
      </div>

      {b.reviewStars ? (
        <div>
          <SectionTitle icon="reviews">Đánh giá của khách</SectionTitle>
          <div className="flex items-center gap-2 text-sm">
            <StarRating value={b.reviewStars} />
            <a href={`/admin/reviews?search=${encodeURIComponent(b.userName)}`} className="text-primary font-bold hover:underline">Xem đánh giá</a>
          </div>
        </div>
      ) : null}

      {b.updatedAt && <p className="text-xs text-slate-400">Cập nhật lần cuối {formatDateTime(b.updatedAt)}</p>}
    </SidePanel>
  );
}
