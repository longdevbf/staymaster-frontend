import { fetchClient, downloadFile } from '@/lib/api-client';
import { Booking, CreateBookingRequest, OccupancyRate, PriceQuote, BookedRange } from '@/types/api';

export const BookingService = {
  /**
   * Create a new booking
   */
  async createBooking(data: CreateBookingRequest) {
    return fetchClient<Booking>('/bookings', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Get bookings for the currently authenticated user
   */
  async getMyBookings() {
    return fetchClient<Booking[]>('/bookings/my', {
      method: 'GET',
    });
  },

  /**
   * Get all bookings across the system (Admin only)
   */
  async getAllBookings() {
    return fetchClient<Booking[]>('/bookings', {
      method: 'GET',
    });
  },

  /**
   * Get one booking (owner, partner of the room, or admin)
   */
  async getBooking(id: number) {
    return fetchClient<Booking>(`/bookings/${id}`, {
      method: 'GET',
    });
  },

  /**
   * Download the PDF invoice of a completed booking
   */
  async downloadInvoice(id: number) {
    return downloadFile(`/bookings/${id}/invoice`, `INV-${String(id).padStart(6, '0')}.pdf`);
  },

  /**
   * Ask the backend to check SePay for the transfer, then return the booking
   */
  async syncPayment(id: number) {
    return fetchClient<Booking>(`/bookings/${id}/sync`, {
      method: 'GET',
    });
  },

  /**
   * Confirm a booking (partner who owns the room, or admin)
   */
  async confirmBooking(id: number) {
    return fetchClient<Booking>(`/bookings/${id}/confirm`, {
      method: 'PUT',
    });
  },

  /**
   * Cancel a booking
   */
  async cancelBooking(id: number, reason?: string) {
    return fetchClient<Booking>(`/bookings/${id}/cancel`, {
      method: 'PUT',
      body: reason ? JSON.stringify({ reason }) : undefined,
    });
  },

  /** Báo giá: tiền phòng (có giá cuối tuần) + phí dịch vụ + thuế. Ngày dạng YYYY-MM-DD. */
  async quote(roomId: number, checkIn: string, checkOut: string) {
    const params = new URLSearchParams({ checkIn, checkOut });
    return fetchClient<PriceQuote>(`/rooms/${roomId}/quote?${params}`, { method: 'GET' });
  },

  /** Các khoảng ngày phòng đã kín (để làm mờ trên lịch) */
  async bookedRanges(roomId: number) {
    return fetchClient<BookedRange[]>(`/rooms/${roomId}/booked-ranges`, { method: 'GET' });
  },

  /**
   * Get occupancy rates for a specific period (Admin only)
   * Dates should be formatted as YYYY-MM-DD
   */
  async getOccupancyRates(from: string, to: string) {
    return fetchClient<OccupancyRate[]>(`/bookings/occupancy?from=${from}&to=${to}`, {
      method: 'GET',
    });
  },

  /**
   * Get bookings for a partner
   */
  async getPartnerBookings() {
    return fetchClient<Booking[]>('/bookings/partner', {
      method: 'GET',
    });
  },

  /**
   * Check in a booking
   */
  async checkIn(id: number) {
    return fetchClient<Booking>(`/bookings/${id}/checkin`, {
      method: 'PUT',
    });
  },

  /**
   * Complete (checkout) a booking
   */
  async complete(id: number) {
    return fetchClient<Booking>(`/bookings/${id}/complete`, {
      method: 'PUT',
    });
  }
};
