import { fetchClient } from "@/lib/api-client";
import type { CalendarBlock, PartnerCalendar, PartnerRevenueReport } from "@/types/api";

export const PartnerToolsService = {
  /** Tiền chủ nhà nhận theo tháng trả phòng (tiền phòng + thuế, không gồm phí dịch vụ khách trả) */
  revenueReport(months = 12) {
    return fetchClient<PartnerRevenueReport>(`/partner/revenue-report?months=${months}`);
  },

  /** Lịch phòng × ngày. from dạng YYYY-MM-DD */
  calendar(from: string, days = 31) {
    return fetchClient<PartnerCalendar>(`/partner/calendar?from=${from}&days=${days}`);
  },

  /** Chặn phòng từ ngày from tới trước ngày to (to = ngày đầu tiên mở lại) */
  addBlock(roomId: number, from: string, to: string, reason?: string) {
    return fetchClient<CalendarBlock>(`/rooms/${roomId}/blocks`, {
      method: "POST",
      body: JSON.stringify({ from, to, reason: reason?.trim() || null }),
    });
  },

  removeBlock(roomId: number, blockId: number) {
    return fetchClient<void>(`/rooms/${roomId}/blocks/${blockId}`, { method: "DELETE" });
  },
};
