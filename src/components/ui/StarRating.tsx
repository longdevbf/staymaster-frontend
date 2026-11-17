"use client";

import { useState } from "react";

/** Hiển thị số sao (có nửa sao) hoặc cho chọn sao khi có onChange. */
export function StarRating({
  value,
  onChange,
  size = "text-base",
  label,
}: {
  value: number;
  onChange?: (stars: number) => void;
  size?: string;
  label?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;
  const words = ["", "Tệ", "Chưa tốt", "Bình thường", "Tốt", "Tuyệt vời"];

  return (
    <span className="inline-flex items-center gap-0.5" aria-label={label ?? `${value} trên 5 sao`}
      role={onChange ? "radiogroup" : "img"}>
      {[1, 2, 3, 4, 5].map(n => {
        const fill = shown >= n ? 1 : shown >= n - 0.5 ? 0.5 : 0;
        const icon = fill === 0.5 ? "star_half" : "star";
        const style = { fontVariationSettings: `'FILL' ${fill > 0 ? 1 : 0}` };
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} sao — ${words[n]}`}
            onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(null)} onClick={() => onChange(n)}
            className={`material-symbols-outlined ${size} ${fill ? "text-amber-400" : "text-slate-300"} hover:scale-110 transition-transform`}
            style={style}>
            star
          </button>
        ) : (
          <span key={n} className={`material-symbols-outlined ${size} ${fill ? "text-amber-400" : "text-slate-300"}`} style={style}>
            {icon}
          </span>
        );
      })}
      {onChange && <span className="ml-2 text-sm font-bold text-slate-600 w-24">{words[shown] || "Chọn số sao"}</span>}
    </span>
  );
}
