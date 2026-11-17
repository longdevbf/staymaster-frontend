"use client";

import { useEffect, useState } from "react";
import { SettingsService } from "@/services/admin.service";
import type { PublicSettings } from "@/types/api";

/** Giá trị mặc định khi chưa tải được cấu hình (khớp mặc định của backend) */
export const DEFAULT_SETTINGS: PublicSettings = {
  serviceFeeRate: 0.1,
  taxRate: 0.05,
  paymentHoldMinutes: 30,
  supportEmail: "support@staymaster.vn",
  supportPhone: "1900 0000",
};

let cache: Promise<PublicSettings> | null = null;

export function loadPublicSettings(): Promise<PublicSettings> {
  cache ??= SettingsService.getPublic().catch(() => {
    cache = null;
    return DEFAULT_SETTINGS;
  });
  return cache;
}

/** Gọi sau khi admin lưu cấu hình để các trang đọc lại giá trị mới */
export function invalidatePublicSettings() {
  cache = null;
}

/** Phí dịch vụ, thuế, thời gian giữ phòng, liên hệ hỗ trợ do admin cấu hình */
export function usePublicSettings(): PublicSettings {
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  useEffect(() => {
    let alive = true;
    loadPublicSettings().then(s => alive && setSettings(s));
    return () => {
      alive = false;
    };
  }, []);
  return settings;
}

/** 0.1 → "10%" */
export const percent = (rate: number) => `${Math.round(rate * 1000) / 10}%`;
