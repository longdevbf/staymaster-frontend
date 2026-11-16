import { useCallback, useMemo, useSyncExternalStore } from 'react';

export interface UserInfo {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  role: 'admin' | 'partner' | 'customer';
  avatar?: string;
}

const USER_KEY = 'user';
const TOKEN_KEY = 'access_token';
/** Bắn khi thông tin đăng nhập đổi trong cùng tab (sự kiện "storage" chỉ bắn ở tab khác). */
const AUTH_EVENT = 'auth-update';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(AUTH_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(AUTH_EVENT, onChange);
  };
}

function readStoredUser(): string | null {
  try {
    return localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}

const subscribeNothing = () => () => {};

/**
 * Người dùng đang đăng nhập, đọc từ localStorage và tự cập nhật khi đăng nhập/đăng xuất ở tab này hoặc tab khác.
 * `loading` là true cho tới khi chạy ở trình duyệt (lúc render phía server chưa biết ai đăng nhập).
 */
export function useAuth() {
  const raw = useSyncExternalStore(subscribe, readStoredUser, () => null);
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);

  const user = useMemo<UserInfo | null>(() => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as UserInfo;
      return { ...parsed, role: (parsed.role ?? 'customer').toLowerCase() as UserInfo['role'] };
    } catch {
      console.error("Failed to parse user from localStorage");
      return null;
    }
  }, [raw]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event(AUTH_EVENT));
    window.location.href = '/login';
  }, []);

  const updateProfile = useCallback((newData: Partial<UserInfo>) => {
    const current = readStoredUser();
    if (!current) return;
    try {
      localStorage.setItem(USER_KEY, JSON.stringify({ ...JSON.parse(current), ...newData }));
      window.dispatchEvent(new Event(AUTH_EVENT));
    } catch (e) {
      console.error("Failed to update stored user", e);
    }
  }, []);

  return {
    user,
    isLoggedIn: !!user,
    loading: !hydrated,
    logout,
    updateProfile
  };
}
