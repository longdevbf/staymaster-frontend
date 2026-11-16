import type { Amenity } from "@/types/api";

/**
 * Bảng tien_ich lưu tên không dấu ("May lanh") và khoá icon riêng ("ac").
 * Map sang icon Material Symbols và tên tiếng Việt có dấu để hiển thị.
 */
const AMENITY_DISPLAY: Record<string, { icon: string; label: string }> = {
  wifi: { icon: "wifi", label: "Wifi" },
  ac: { icon: "ac_unit", label: "Máy lạnh" },
  tv: { icon: "tv", label: "TV" },
  fridge: { icon: "kitchen", label: "Tủ lạnh" },
  balcony: { icon: "balcony", label: "Ban công" },
  pool: { icon: "pool", label: "Hồ bơi" },
  kitchen: { icon: "countertops", label: "Bếp riêng" },
  washer: { icon: "local_laundry_service", label: "Máy giặt" },
  parking: { icon: "local_parking", label: "Bãi đỗ xe" },
  elevator: { icon: "elevator", label: "Thang máy" },
  reception: { icon: "concierge", label: "Lễ tân 24/7" },
  breakfast: { icon: "free_breakfast", label: "Ăn sáng" },
  gym: { icon: "fitness_center", label: "Phòng gym" },
  security: { icon: "security", label: "Bảo vệ" },
  camera: { icon: "videocam", label: "Camera an ninh" },
  desk: { icon: "desk", label: "Bàn làm việc" },
  bath: { icon: "bathtub", label: "Bồn tắm" },
  dryer: { icon: "dry", label: "Máy sấy tóc" },
  iron: { icon: "iron", label: "Bàn ủi" },
  "sea-view": { icon: "beach_access", label: "View biển" },
};

export function amenityDisplay(amenity: Amenity): { icon: string; label: string } {
  return AMENITY_DISPLAY[amenity.icon ?? ""] ?? { icon: "check_circle", label: amenity.name };
}
