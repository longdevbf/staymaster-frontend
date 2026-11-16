import { fetchClient } from '@/lib/api-client';
import { BusinessFinanceSummary, AdminFinanceSummary, CreatePayoutRequest, Payout, ProcessPayoutRequest } from '@/types/api';

export const FinanceService = {
  /**
   * Get financial summary for the currently authenticated partner
   */
  async getBusinessSummary() {
    return fetchClient<BusinessFinanceSummary>('/finance/business', {
      method: 'GET',
    });
  },

  /**
   * Get system-wide financial summary (Admin only)
   */
  async getAdminSummary() {
    return fetchClient<AdminFinanceSummary>('/finance/admin', {
      method: 'GET',
    });
  },

  async createPayoutRequest(data: CreatePayoutRequest) {
    return fetchClient<Payout>('/finance/payout/request', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getMyPayouts() {
    return fetchClient<Payout[]>('/finance/payout/my-payouts', {
      method: 'GET',
    });
  },

  async getAllPayouts() {
    return fetchClient<Payout[]>('/finance/payout/all', {
      method: 'GET',
    });
  },

  async processPayout(id: number, data: ProcessPayoutRequest) {
    return fetchClient<Payout>(`/finance/payout/${id}/process`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
};
