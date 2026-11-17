"use client";

import { useSyncExternalStore } from "react";
import toast from "react-hot-toast";
import { FavoriteService } from "@/services/favorite.service";

// Danh sách id phòng đã lưu của người đang đăng nhập, dùng chung giữa các trang
let ids = new Set<number>();
let loadedFor: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

function token() {
  try {
    return localStorage.getItem("access_token");
  } catch {
    return null;
  }
}

function ensureLoaded() {
  const t = token();
  if (!t) {
    if (ids.size) {
      ids = new Set();
      emit();
    }
    loadedFor = null;
    return;
  }
  if (loadedFor === t) return;
  loadedFor = t;
  FavoriteService.ids()
    .then(list => {
      ids = new Set(list);
      emit();
    })
    .catch(() => {
      loadedFor = null;
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensureLoaded();
  return () => listeners.delete(listener);
}

const EMPTY = new Set<number>();

/** Set id phòng đã lưu (rỗng khi chưa đăng nhập) */
export function useFavoriteIds(): Set<number> {
  return useSyncExternalStore(subscribe, () => ids, () => EMPTY);
}

/** Bật / tắt lưu phòng. Trả về false nếu chưa đăng nhập. */
export async function toggleFavorite(roomId: number): Promise<boolean> {
  if (!token()) {
    toast.error("Đăng nhập để lưu phòng yêu thích");
    return false;
  }
  const saved = ids.has(roomId);
  const next = new Set(ids);
  if (saved) next.delete(roomId);
  else next.add(roomId);
  ids = next;
  emit();
  try {
    if (saved) await FavoriteService.remove(roomId);
    else await FavoriteService.add(roomId);
    toast.success(saved ? "Đã bỏ khỏi danh sách yêu thích" : "Đã lưu vào danh sách yêu thích");
  } catch {
    const back = new Set(ids);
    if (saved) back.add(roomId);
    else back.delete(roomId);
    ids = back;
    emit();
    toast.error("Không lưu được, vui lòng thử lại");
  }
  return true;
}
