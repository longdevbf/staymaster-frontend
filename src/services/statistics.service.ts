import { fetchClient } from '@/lib/api-client';
import { 
  RevenueResponse, 
  OccupancyRateResponse, 
  TopBookedRoomDto, 
  RoomRecommendationDto,
  PartnerStats,
  RevenueReport
} from '@/types/api';

export const StatisticsService = {
  /**
   * Get total revenue across the entire system
   */
  async getTotalSystemRevenue() {
    return fetchClient<RevenueResponse>('/statistics/revenue', {
      method: 'GET',
    });
  },

  /**
   * Get revenue for a specific property/hotel
   */
  async getPropertyRevenue(propertyId: number) {
    return fetchClient<RevenueResponse>(`/statistics/revenue/property/${propertyId}`, {
      method: 'GET',
    });
  },

  /**
   * Get today's occupancy rate across the system
   */
  async getOccupancyRate() {
    return fetchClient<OccupancyRateResponse>('/statistics/occupancy-rate', {
      method: 'GET',
    });
  },

  /**
   * Get top 5 most booked rooms
   */
  async getTopBookedRooms() {
    return fetchClient<TopBookedRoomDto[]>('/statistics/top-booked-rooms', {
      method: 'GET',
    });
  },

  /**
   * Get suggested rooms based on rating and booking count algorithm
   */
  async getRoomRecommendations(location?: { lat: number; lng: number }) {
    const query = location ? `?lat=${location.lat}&lng=${location.lng}` : '';
    return fetchClient<RoomRecommendationDto[]>(`/statistics/recommendations${query}`, {
      method: 'GET',
    });
  },

  /**
   * Monthly revenue and top properties (Admin)
   */
  async getRevenueReport(months = 12) {
    return fetchClient<RevenueReport>(`/statistics/revenue/report?months=${months}`, {
      method: 'GET',
    });
  },

  /**
   * Get dashboard stats for the authenticated partner
   */
  async getPartnerStats() {
    return fetchClient<PartnerStats>('/statistics/partner-stats', {
      method: 'GET',
    });
  }
};
