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
    throw new ApiError(response.status, data?.message || response.statusText || 'Không tải được file', data);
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
      throw new ApiError(
        response.status,
        data?.message || response.statusText || 'An error occurred',
        data
      );
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Network or other unexpected errors
    throw new ApiError(500, error instanceof Error ? error.message : 'Unknown error');
  }
}
