import { fetchClient } from "@/lib/api-client";
import type { AuditLogPage } from "@/types/api";

export const AuditService = {
  /** Nhật ký thao tác (Admin) */
  async list(params: { page?: number; pageSize?: number; action?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.pageSize) query.set("pageSize", String(params.pageSize));
    if (params.action) query.set("action", params.action);
    if (params.q) query.set("q", params.q);
    return fetchClient<AuditLogPage>(`/admin/audit-logs?${query}`, { method: "GET" });
  },
};
