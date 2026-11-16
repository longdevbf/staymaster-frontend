import { fetchClient } from "@/lib/api-client";
import type { ChatReply, ChatTurn } from "@/types/api";

export const ChatService = {
  /** Gửi lịch sử hội thoại (tối đa 10 lượt gần nhất) và nhận câu trả lời của trợ lý */
  async send(messages: ChatTurn[], roomId?: number) {
    return fetchClient<ChatReply>("/chat", {
      method: "POST",
      body: JSON.stringify({ messages: messages.slice(-10), roomId }),
    });
  },
};
