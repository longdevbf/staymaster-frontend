/**
 * Chuẩn hoá chuỗi để so khớp không phân biệt hoa thường và dấu tiếng Việt:
 * "Hà Nội" và "Ha Noi" đều thành "ha noi". Dữ liệu mẫu trong DB lưu tên thành phố không dấu.
 */
export function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}
