import { fetchClient } from "@/lib/api-client";
import type { InboxQuestion } from "@/types/api";

export const InboxService = {
  /** Khách gửi câu hỏi cho chủ nhà của một phòng */
  async ask(roomId: number, question: string) {
    return fetchClient<{ id: number; message: string }>("/inbox", {
      method: "POST",
      body: JSON.stringify({ roomId, question }),
    });
  },

  /** Đối tác: câu hỏi về cơ sở của mình. Admin: câu hỏi gửi bộ phận hỗ trợ */
  async list(status: "open" | "answered" | "all" = "open") {
    return fetchClient<InboxQuestion[]>(`/inbox?status=${status}`, { method: "GET" });
  },

  /** Câu hỏi khách đã gửi */
  async mine() {
    return fetchClient<InboxQuestion[]>("/inbox/mine", { method: "GET" });
  },

  async answer(id: number, answer: string) {
    return fetchClient<{ message: string }>(`/inbox/${id}/answer`, {
      method: "POST",
      body: JSON.stringify({ answer }),
    });
  },
};
