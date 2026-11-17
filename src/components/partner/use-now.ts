"use client";

import { useEffect, useState } from "react";
import { isoDay } from "@/lib/format";

/** Thời điểm hiện tại (ms), tự cập nhật sau mỗi `intervalMs` */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** Hôm nay dạng YYYY-MM-DD theo giờ máy, đổi khi qua nửa đêm */
export function useToday(): string {
  const now = useNow(60_000);
  return isoDay(0, new Date(now));
}
