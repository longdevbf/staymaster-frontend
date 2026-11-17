import { fetchClient } from "@/lib/api-client";
import type { Room } from "@/types/api";

export interface Property {
  id: number;
  partnerId: number;
  name: string;
  type: string;
  city: string;
  district: string;
  ward: string;
  detailedAddress: string;
  description?: string;
  imageUrl?: string;
  status: string;
  latitude?: number | null;
  longitude?: number | null;
  /** "14:00:00" */
  defaultCheckInTime?: string | null;
  defaultCheckOutTime?: string | null;
  averageRating?: number | null;
  totalReviews?: number | null;
  rooms?: Room[];
}

export const PropertyService = {
  async getMyProperty() {
    return await fetchClient<Property>('/properties/my');
  },
  async getPartnerProperties() {
    return await fetchClient<Property[]>('/properties/partner');
  },
  /** checkInTime / checkOutTime dạng "14:00" */
  async updateMyProperty(data: Partial<Property> & { checkInTime?: string; checkOutTime?: string }) {
    return await fetchClient<{ message: string; property: Property }>('/properties/my', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }
};

/** Cơ sở còn thiếu gì để hiện đúng trong tìm kiếm và gợi ý gần tôi */
export function propertyMissing(p: Property | null | undefined): string[] {
  if (!p) return [];
  const missing: string[] = [];
  const blank = (v?: string | null) => !v || !v.trim() || v.trim() === "Chưa cập nhật";
  if (blank(p.city) || blank(p.detailedAddress)) missing.push("địa chỉ");
  if (!p.latitude || !p.longitude) missing.push("vị trí trên bản đồ");
  if (!p.imageUrl) missing.push("ảnh cơ sở");
  if (blank(p.description)) missing.push("mô tả");
  return missing;
}
