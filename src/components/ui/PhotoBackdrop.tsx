/**
 * Nền ảnh ghép từ ảnh chỗ nghỉ (public/images/backdrop), phủ lớp màu tối để chữ trắng đọc rõ.
 * Ảnh gốc chỉ 512px nên ghép thành lưới thay vì phóng một ảnh ra cả khung (sẽ bị mờ).
 * Đặt trong khối `relative overflow-hidden`; nội dung phía trên cần `relative`.
 */

const PHOTOS = Array.from({ length: 8 }, (_, i) => `/images/backdrop/stay-${i + 1}.jpg`);

type Variant = "hero" | "band" | "panel" | "cover";

const GRID: Record<Variant, string> = {
  // trang chủ: 2×2 trên điện thoại, 4×2 trên màn rộng
  hero: "grid-cols-2 grid-rows-2 lg:grid-cols-4",
  // dải ngang thấp (khối chủ nhà, đầu trang trợ giúp)
  band: "grid-cols-2 grid-rows-1 sm:grid-cols-4",
  // khung đứng (cạnh form đăng nhập)
  panel: "grid-cols-2 grid-rows-3",
  // ảnh bìa hồ sơ
  cover: "grid-cols-3 grid-rows-1 sm:grid-cols-6",
};

const COUNT: Record<Variant, number> = { hero: 8, band: 4, panel: 6, cover: 6 };

const OVERLAY: Record<Variant, string> = {
  hero: "bg-gradient-to-r from-slate-950/90 via-slate-900/70 to-blue-950/40",
  band: "bg-gradient-to-r from-slate-950/95 via-slate-900/85 to-slate-900/60",
  panel: "bg-gradient-to-t from-slate-950/90 via-slate-900/50 to-slate-900/20",
  cover: "bg-gradient-to-r from-blue-950/70 via-slate-900/40 to-slate-900/20",
};

export function PhotoBackdrop({ variant = "hero", offset = 0 }: { variant?: Variant; offset?: number }) {
  const photos = Array.from({ length: COUNT[variant] }, (_, i) => PHOTOS[(i + offset) % PHOTOS.length]);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 bg-slate-900">
      <div className={`grid h-full w-full gap-0.5 ${GRID[variant]}`}>
        {photos.map((src, i) => (
          <div
            key={src + i}
            // 4 ô cuối của lưới hero chỉ hiện trên màn rộng
            className={`relative overflow-hidden ${variant === "hero" && i >= 4 ? "hidden lg:block" : ""} ${variant === "band" && i >= 2 ? "hidden sm:block" : ""} ${variant === "cover" && i >= 3 ? "hidden sm:block" : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" decoding="async" className="h-full w-full object-cover" />
          </div>
        ))}
      </div>
      <div className={`absolute inset-0 ${OVERLAY[variant]}`} />
    </div>
  );
}
