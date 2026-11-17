import { fetchClient } from '@/lib/api-client';
import { Room, CreateRoomRequest, UpdateRoomRequest, RoomAvailabilityResponse, Amenity } from '@/types/api';

export const RoomService = {
  /**
   * Get all available rooms
   */
  async getAllRooms() {
    return fetchClient<Room[]>('/rooms', {
      method: 'GET',
    });
  },

  /**
   * Get single room details
   */
  async getRoomById(id: number) {
    return fetchClient<Room>(`/rooms/${id}`, {
      method: 'GET',
    });
  },

  /**
   * Create a new room (Requires Admin/Partner role)
   */
  async createRoom(data: CreateRoomRequest) {
    return fetchClient<Room>('/rooms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Update an existing room (Requires Admin/Partner role)
   */
  async updateRoom(id: number, data: UpdateRoomRequest) {
    return fetchClient<Room>(`/rooms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete a room (Requires Admin/Partner role)
   */
  async deleteRoom(id: number) {
    return fetchClient<{ message: string }>(`/rooms/${id}`, {
      method: 'DELETE',
    });
  },

  async getAdminRooms() {
    return fetchClient<Room[]>('/rooms/admin', {
      method: 'GET',
    });
  },

  async getMyListings() {
    return fetchClient<Room[]>('/rooms/my-listings', {
      method: 'GET',
    });
  },

  async approveRoom(id: number) {
    return fetchClient<{ message: string }>(`/rooms/${id}/approve`, {
      method: 'PUT',
    });
  },

  async rejectRoom(id: number, reason?: string) {
    return fetchClient<{ message: string }>(`/rooms/${id}/reject`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason ?? null }),
    });
  },

  /** Admin: ẩn phòng đang hoạt động khỏi trang tìm kiếm */
  async hideRoom(id: number) {
    return fetchClient<{ message: string }>(`/rooms/${id}/hide`, {
      method: 'PUT',
    });
  },

  /** Admin: hiển thị lại phòng đã ẩn */
  async showRoom(id: number) {
    return fetchClient<{ message: string }>(`/rooms/${id}/show`, {
      method: 'PUT',
    });
  },

  /** Danh sách tiện ích để chọn khi đăng phòng */
  async getAmenities() {
    return fetchClient<Amenity[]>('/amenities', { method: 'GET' });
  },

  /**
   * Id các phòng đã kín trong khoảng ngày (định dạng YYYY-MM-DD).
   */
  async getAvailability(checkIn: string, checkOut: string) {
    const params = new URLSearchParams({ checkIn, checkOut });
    return fetchClient<RoomAvailabilityResponse>(`/rooms/availability?${params}`, {
      method: 'GET',
    });
  }
};
