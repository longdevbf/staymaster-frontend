import { fetchClient } from "@/lib/api-client";
import type { PagedReviews, Review, RoomReviews } from "@/types/api";

export const ReviewService = {
  /** Đánh giá đang hiển thị của một phòng, kèm điểm trung bình và phân bố sao */
  getRoomReviews(roomId: number, page = 1, pageSize = 10) {
    return fetchClient<RoomReviews>(`/rooms/${roomId}/reviews?page=${page}&pageSize=${pageSize}`);
  },

  /** Đánh giá tốt gần đây cho trang chủ */
  getFeatured(take = 6) {
    return fetchClient<Review[]>(`/reviews/featured?take=${take}`);
  },

  /** Khách đánh giá đơn đã hoàn thành (mỗi đơn một lần) */
  create(bookingId: number, stars: number, comment?: string) {
    return fetchClient<Review>(`/bookings/${bookingId}/review`, {
      method: "POST",
      body: JSON.stringify({ stars, comment: comment?.trim() || null }),
    });
  },

  /** Chủ nhà: đánh giá về các phòng của mình */
  getPartnerReviews() {
    return fetchClient<Review[]>("/reviews/partner");
  },

  /** Chủ nhà (hoặc admin) trả lời công khai */
  reply(reviewId: number, reply: string) {
    return fetchClient<Review>(`/reviews/${reviewId}/reply`, {
      method: "PUT",
      body: JSON.stringify({ reply }),
    });
  },

  /** Admin: danh sách để kiểm duyệt. status = all | visible | hidden */
  getAdminReviews(params: { search?: string; status?: string; stars?: number; maxStars?: number; page?: number; pageSize?: number }) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
    });
    return fetchClient<PagedReviews>(`/admin/reviews?${q}`);
  },

  hide(reviewId: number, reason: string) {
    return fetchClient<Review>(`/admin/reviews/${reviewId}/hide`, {
      method: "PUT",
      body: JSON.stringify({ reason }),
    });
  },

  show(reviewId: number) {
    return fetchClient<Review>(`/admin/reviews/${reviewId}/show`, { method: "PUT" });
  },
};
