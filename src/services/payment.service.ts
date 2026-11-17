import { fetchClient } from "@/lib/api-client";

export interface BankInfo {
  bankId: string;
  accountNumber: string;
  accountName: string;
}

export const PaymentService = {
  /** Tài khoản nhận tiền để tạo mã VietQR (cấu hình SePay ở backend) */
  async getBankInfo() {
    return fetchClient<BankInfo>("/payment/bank-info", { method: "GET" });
  },
};
