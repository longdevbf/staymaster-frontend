"use client";

import { useSyncExternalStore } from "react";

// Đồng hồ dùng chung, nhảy mỗi giây khi có component đang dùng (đếm ngược giữ phòng...)
let now = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function tick() {
  now = Date.now();
  listeners.forEach(l => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(tick, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
      // Không để lại giờ cũ cho lần dùng sau (0 = chưa biết)
      now = 0;
    }
  };
}

const subscribeNothing = () => () => {};

/**
 * Thời điểm hiện tại (ms), cập nhật mỗi giây. Trả 0 khi render phía server / chưa chạy ở trình duyệt,
 * hoặc khi `enabled` = false (không cần đồng hồ chạy).
 */
export function useNow(enabled = true): number {
  return useSyncExternalStore(enabled ? subscribe : subscribeNothing, () => (enabled ? now : 0), () => 0);
}
