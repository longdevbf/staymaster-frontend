// Thông tin liên hệ hỗ trợ dùng chung (footer, trang Liên hệ, trợ giúp chủ nhà).
// Đặt NEXT_PUBLIC_SUPPORT_EMAIL / NEXT_PUBLIC_SUPPORT_PHONE khi triển khai để thay giá trị mặc định.

export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@staymaster.vn";
export const SUPPORT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? "1900 0000";

/** "1900 0000" → "tel:19000000" */
export const SUPPORT_PHONE_HREF = `tel:${SUPPORT_PHONE.replace(/[^\d+]/g, "")}`;
