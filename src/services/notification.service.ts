import { fetchClient } from "@/lib/api-client";
import type { NotificationList } from "@/types/api";

export const NotificationService = {
  list(take = 20) {
    return fetchClient<NotificationList>(`/notifications?take=${take}`);
  },
  unreadCount() {
    return fetchClient<{ unread: number }>("/notifications/unread-count");
  },
  markRead(id: number) {
    return fetchClient<void>(`/notifications/${id}/read`, { method: "PUT" });
  },
  markAllRead() {
    return fetchClient<void>("/notifications/read-all", { method: "PUT" });
  },
};
