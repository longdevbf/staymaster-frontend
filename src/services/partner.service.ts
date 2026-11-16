import { fetchClient } from "@/lib/api-client";
import type { BankAccount, PartnerProfile, SaveBankAccountRequest, UpdatePartnerProfileRequest } from "@/types/api";

export const PartnerService = {
  getPartnerProfile: async () => {
    return fetchClient<PartnerProfile>("/partner/profile");
  },

  updatePartnerProfile: async (data: UpdatePartnerProfileRequest) => {
    return fetchClient<PartnerProfile>("/partner/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  getBankAccounts: async () => {
    return fetchClient<BankAccount[]>("/partner/bank-accounts");
  },

  saveBankAccount: async (data: SaveBankAccountRequest) => {
    return fetchClient<void>("/partner/bank-accounts", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  deleteBankAccount: async (id: number) => {
    return fetchClient<void>(`/partner/bank-accounts/${id}`, {
      method: "DELETE",
    });
  },
};
