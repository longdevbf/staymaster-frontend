import { fetchClient } from "@/lib/api-client";
import type { InboxMessage, InboxQuestion } from "@/types/api";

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

  /** Một cuộc trò chuyện kèm toàn bộ tin nhắn (khách của nó, chủ nhà của nó, admin) */
  async get(id: number) {
    return fetchClient<InboxQuestion>(`/inbox/${id}`, { method: "GET" });
  },

  /** Nhắn tiếp trong cuộc trò chuyện (khách hoặc chủ nhà/hỗ trợ) */
  async send(id: number, content: string) {
    return fetchClient<InboxMessage>(`/inbox/${id}/messages`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  },

  async answer(id: number, answer: string) {
    return fetchClient<{ message: string }>(`/inbox/${id}/answer`, {
      method: "POST",
      body: JSON.stringify({ answer }),
    });
  },
};
