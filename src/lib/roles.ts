/** Tên hiển thị của vai trò; giá trị trong token luôn là admin / partner / customer. */
const ROLE_LABEL: Record<string, string> = {
  admin: "Quản trị viên",
  partner: "Chủ nhà",
  customer: "Khách hàng",
};

export function roleLabel(role: string | null | undefined, fallback = "Khách"): string {
  if (!role) return fallback;
  return ROLE_LABEL[role.toLowerCase()] ?? role;
}
