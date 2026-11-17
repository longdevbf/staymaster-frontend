"use client";

import { toggleFavorite, useFavoriteIds } from "@/lib/favorites";

/** Nút tim lưu phòng. variant "icon" cho thẻ phòng, "button" cho trang chi tiết. */
export function FavoriteButton({ roomId, variant = "icon", className = "" }: { roomId: number; variant?: "icon" | "button"; className?: string }) {
  const saved = useFavoriteIds().has(roomId);
  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    void toggleFavorite(roomId);
  };
  const icon = (
    <span className={`material-symbols-outlined ${saved ? "text-rose-500" : ""}`}
      style={{ fontVariationSettings: `'FILL' ${saved ? 1 : 0}` }}>
      favorite
    </span>
  );
  if (variant === "button") {
    return (
      <button type="button" onClick={onClick} aria-pressed={saved}
        className={`p-3 rounded-2xl bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-2 font-bold text-sm ${className}`}>
        {icon} {saved ? "Đã lưu" : "Lưu lại"}
      </button>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-pressed={saved} aria-label={saved ? "Bỏ lưu phòng" : "Lưu phòng"}
      className={`h-9 w-9 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow hover:scale-110 transition-transform text-slate-700 ${className}`}>
      {icon}
    </button>
  );
}
