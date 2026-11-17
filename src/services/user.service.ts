import { fetchClient } from "@/lib/api-client";
import type { UpdateProfileRequest, UserProfile } from "@/types/api";

export class UserService {
  static async getAllUsers() {
    return fetchClient<UserProfile[]>("/users");
  }

  static async getProfile() {
    return fetchClient<UserProfile>("/users/profile");
  }

  static async updateProfile(data: UpdateProfileRequest) {
    return fetchClient<UserProfile>("/users/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  /** Admin khoá tài khoản (không xoá dữ liệu) */
  static async lockUser(id: number, reason?: string) {
    return fetchClient<{ message: string }>(`/users/${id}/lock`, {
      method: "PUT",
      body: JSON.stringify({ reason: reason ?? null }),
    });
  }

  /** Admin cấp mật khẩu tạm (khi người dùng quên mật khẩu và hệ thống không gửi email) */
  static async resetPassword(id: number) {
    return fetchClient<{ temporaryPassword: string; message: string }>(`/users/${id}/reset-password`, { method: "PUT" });
  }

  static async unlockUser(id: number) {
    return fetchClient<{ message: string }>(`/users/${id}/unlock`, { method: "PUT" });
  }

  static async deleteUser(id: number) {
    return fetchClient<{ message: string }>(`/users/${id}`, {
      method: "DELETE",
    });
  }
}
