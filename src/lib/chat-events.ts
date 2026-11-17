/** Mở khung chat ở cuộc trò chuyện với chủ nhà (ví dụ sau khi gửi câu hỏi từ trang chi tiết phòng). */
export const OPEN_CONVERSATION_EVENT = "staymaster:open-conversation";

export function openConversation(id: number) {
  window.dispatchEvent(new CustomEvent<number>(OPEN_CONVERSATION_EVENT, { detail: id }));
}
