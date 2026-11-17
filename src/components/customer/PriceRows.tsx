import type { ReactNode } from "react";
import type { Booking, PriceQuote } from "@/types/api";
import { formatVnd } from "@/lib/format";
import { percent } from "@/lib/settings";

function Row({ label, sub, value }: { label: ReactNode; sub?: ReactNode; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm font-medium text-slate-600">
      <div className="min-w-0">
        <p>{label}</p>
        {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
      </div>
      <span className="shrink-0 font-bold text-slate-700">{value}</span>
    </div>
  );
}

function TotalRow({ label = "Tổng cộng", value }: { label?: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3">
      <span className="font-black text-slate-900">{label}</span>
      <span className="text-xl font-black text-slate-900">{value}</span>
    </div>
  );
}

/** Mô tả số đêm của báo giá: "3 đêm (2 đêm cuối tuần)" */
export function quoteNightsLabel(quote: PriceQuote): string {
  return quote.weekendNights > 0
    ? `${quote.nights} đêm (${quote.weekendNights} đêm cuối tuần)`
    : `${quote.nights} đêm`;
}

/** Chi tiết giá lấy nguyên từ BookingService.quote (không tự tính lại). */
export function QuoteRows({ quote, totalLabel }: { quote: PriceQuote; totalLabel?: string }) {
  const weekday = quote.nights - quote.weekendNights;
  const sub =
    quote.weekendNights > 0 && quote.weekendPrice
      ? [
          weekday > 0 ? `${weekday} đêm thường × ${formatVnd(quote.basePrice)}` : null,
          `${quote.weekendNights} đêm cuối tuần (T6, T7) × ${formatVnd(quote.weekendPrice)}`,
        ]
          .filter(Boolean)
          .join(" · ")
      : `${formatVnd(quote.basePrice)} × ${quote.nights} đêm`;
  return (
    <div className="space-y-3">
      <Row label={`Tiền phòng · ${quoteNightsLabel(quote)}`} sub={sub} value={formatVnd(quote.subtotal)} />
      <Row label={`Phí dịch vụ StayMaster (${percent(quote.serviceFeeRate)})`} value={formatVnd(quote.serviceFee)} />
      <Row label={`Thuế (${percent(quote.taxRate)})`} value={formatVnd(quote.tax)} />
      <TotalRow label={totalLabel} value={formatVnd(quote.total)} />
    </div>
  );
}

/** Chi tiết giá theo số liệu đã lưu trong đơn (giống hoá đơn PDF của backend). */
export function BookingPriceRows({ booking }: { booking: Booking }) {
  const nights = booking.nights || 0;
  const flat = (booking.pricePerNight || 0) * nights;
  const split = booking.serviceFee != null || booking.tax != null;
  const subtotal = split
    ? booking.totalPrice - (booking.cleaningFee ?? 0) - (booking.serviceFee ?? 0) - (booking.tax ?? 0)
    : flat;
  const other = booking.totalPrice - subtotal - (booking.cleaningFee ?? 0) - (booking.serviceFee ?? 0) - (booking.tax ?? 0);
  return (
    <div className="space-y-3">
      <Row
        label={`Tiền phòng · ${nights} đêm`}
        sub={subtotal === flat ? `${formatVnd(booking.pricePerNight)} × ${nights} đêm` : "Có đêm tính giá cuối tuần (T6, T7)"}
        value={formatVnd(subtotal)}
      />
      {(booking.cleaningFee ?? 0) > 0 && <Row label="Phí dọn dẹp" value={formatVnd(booking.cleaningFee)} />}
      {(booking.serviceFee ?? 0) > 0 && <Row label="Phí dịch vụ StayMaster" value={formatVnd(booking.serviceFee)} />}
      {(booking.tax ?? 0) > 0 && <Row label="Thuế" value={formatVnd(booking.tax)} />}
      {other > 0 && <Row label="Phụ phí khác" value={formatVnd(other)} />}
      <TotalRow value={formatVnd(booking.totalPrice)} />
      {booking.deposit != null && booking.deposit > 0 && booking.deposit < booking.totalPrice && (
        <Row label="Tiền cọc" value={formatVnd(booking.deposit)} />
      )}
    </div>
  );
}
