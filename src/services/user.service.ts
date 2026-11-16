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

  static async deleteUser(id: number) {
    return fetchClient<{ message: string }>(`/users/${id}`, {
      method: "DELETE",
    });
  }
}
