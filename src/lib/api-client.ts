export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://staymaster.somee.com/api';

/**
 * Custom Error class to handle API errors consistently
 */
export class ApiError extends Error {
  public status: number;
  public data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
    this.name = 'ApiError';
  }
}

/** Thông báo lỗi để hiện cho người dùng: lấy message của ApiError/Error, nếu không có thì dùng `fallback`. */
export function errorMessage(error: unknown, fallback = "Đã xảy ra lỗi, vui lòng thử lại"): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/**
 * Câu lỗi từ phản hồi của API: ưu tiên `message`, sau đó lỗi kiểm tra dữ liệu đầu tiên (`errors`),
 * cuối cùng là câu tiếng Việt theo mã lỗi (không hiện "Bad Request"/"Unauthorized" tiếng Anh).
 */
function responseMessage(status: number, data: unknown, fallback?: string): string {
  const body = (data ?? {}) as { message?: unknown; errors?: unknown };
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  if (body.errors && typeof body.errors === "object") {
    for (const value of Object.values(body.errors as Record<string, unknown>)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string" && first.trim()) return first;
    }
  }
  if (fallback) return fallback;
  if (status === 400) return "Thông tin chưa hợp lệ, vui lòng kiểm tra lại";
  if (status === 401) return "Phiên đăng nhập đã hết, vui lòng đăng nhập lại";
  if (status === 403) return "Bạn không có quyền thực hiện thao tác này";
  if (status === 404) return "Không tìm thấy dữ liệu";
  if (status === 409) return "Dữ liệu đã thay đổi, vui lòng tải lại trang";
  if (status === 413) return "File quá lớn";
  if (status === 429) return "Thao tác quá nhanh, vui lòng thử lại sau ít phút";
  if (status >= 500) return "Máy chủ đang gặp sự cố, vui lòng thử lại sau";
  return "Đã xảy ra lỗi, vui lòng thử lại";
}

let sessionEnded = false;

/**
 * Token không còn dùng được (hết hạn, tài khoản bị khoá): xoá phiên đăng nhập và đưa về trang đăng nhập
 * kèm lý do, thay vì để trang hiện "chưa có dữ liệu" với một thông báo lỗi khó hiểu.
 */
function endSession(reason: "locked" | "expired") {
  if (typeof window === "undefined" || sessionEnded) return;
  sessionEnded = true;
  localStorage.removeItem("access_token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event("auth-update"));
  const next = window.location.pathname + window.location.search;
  const params = new URLSearchParams({ next, reason });
  window.location.href = `/login?${params.toString()}`;
}

function authHeaders(): Headers {
  const headers = new Headers();
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem("access_token") || process.env.NEXT_PUBLIC_DEV_TOKEN;
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  return headers;
}

/**
 * Tải file (PDF, ảnh...) có kèm token rồi cho trình duyệt lưu về máy.
 */
export async function downloadFile(endpoint: string, fallbackName: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, { headers: authHeaders() });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, responseMessage(response.status, data, 'Không tải được file'), data);
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = decodeURIComponent(name);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Base API Client for making HTTP requests to the backend.
 * Handles automatic JSON parsing, error throwing, and Auth token injectons.
 */
export async function fetchClient<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  // Process headers
  const headers = new Headers(options.headers || {});
  
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  // Inject Authorization token if running on client side (or manage via cookies if SSR)
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem("access_token") || process.env.NEXT_PUBLIC_DEV_TOKEN;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const config: RequestInit = {
    ...options,
    headers,
  };

  try {
    const response = await fetch(url, config);

    // Handle No Content response
    if (response.status === 204) {
      return {} as T;
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const message = responseMessage(response.status, data);
      if (response.status === 401 && headers.has("Authorization") && !endpoint.startsWith("/auth/")) {
        endSession((data as { code?: string } | null)?.code === "account_locked" ? "locked" : "expired");
      }
      throw new ApiError(response.status, message, data);
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Network or other unexpected errors
    throw new ApiError(0, "Không kết nối được máy chủ, vui lòng kiểm tra mạng và thử lại");
  }
}
