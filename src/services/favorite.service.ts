import { fetchClient } from "@/lib/api-client";
import type { Room } from "@/types/api";

export const FavoriteService = {
  ids() {
    return fetchClient<number[]>("/favorites/ids");
  },
  list() {
    return fetchClient<Room[]>("/favorites");
  },
  add(roomId: number) {
    return fetchClient<{ saved: boolean }>(`/favorites/${roomId}`, { method: "POST" });
  },
  remove(roomId: number) {
    return fetchClient<{ saved: boolean }>(`/favorites/${roomId}`, { method: "DELETE" });
  },
};
