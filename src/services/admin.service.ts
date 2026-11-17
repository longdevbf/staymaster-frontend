import { fetchClient } from "@/lib/api-client";
import type { AdminBookingPage, AdminSettings, AdminTodo, PublicSettings } from "@/types/api";

export const AdminService = {
  /** Việc đang chờ admin xử lý */
  todo() {
    return fetchClient<AdminTodo>("/admin/todo");
  },

  /** Đơn toàn hệ thống, có lọc. status = all | pending | confirmed | checked_in | completed | cancelled */
  bookings(params: { status?: string; from?: string; to?: string; propertyId?: number; search?: string; page?: number; pageSize?: number }) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
    });
    return fetchClient<AdminBookingPage>(`/admin/bookings?${q}`);
  },

  properties() {
    return fetchClient<{ id: number; name: string; city?: string }[]>("/admin/properties");
  },

  getSettings() {
    return fetchClient<AdminSettings>("/admin/settings");
  },

  updateSettings(data: AdminSettings) {
    return fetchClient<AdminSettings>("/admin/settings", { method: "PUT", body: JSON.stringify(data) });
  },
};

export const SettingsService = {
  /** Phí, thuế, thời gian giữ phòng, liên hệ hỗ trợ (công khai) */
  getPublic() {
    return fetchClient<PublicSettings>("/settings/public");
  },
};
