/**
 * Lightweight API client using secure HttpOnly session cookies for same-origin web
 * (credentials: 'include' + X-Requested-With CSRF header).
 * For future cross-origin HTTPS native builds (e.g. Capacitor Android with VITE_API_BASE_URL),
 * an optional in-memory Bearer token is used as fallback if WebView restricts third-party cookies.
 */
let memoryToken: string | null = null;

function normalizeApiBaseUrl(): string {
  const raw = String(import.meta.env.VITE_API_BASE_URL || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalHttp) {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

const API_BASE_URL = normalizeApiBaseUrl();

export function isCrossOriginApi(): boolean {
  if (!API_BASE_URL) return false;
  if (typeof window === 'undefined') return true;
  try {
    return new URL(API_BASE_URL).origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (!API_BASE_URL || !path.startsWith('/')) return path;
  return `${API_BASE_URL}${path}`;
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'SHAGHILNI');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  let res: Response;
  try {
    res = await fetch(resolveApiUrl(path), {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new ApiError('تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.', 0);
  }

  let data: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  }

  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'حدث خطأ أثناء تنفيذ الطلب. يرجى المحاولة لاحقاً.';
    throw new ApiError(errMsg, res.status);
  }

  return data as T;
}

export async function downloadProtectedFile(url: string, filename: string): Promise<void> {
  const headers = new Headers();
  headers.set('X-Requested-With', 'SHAGHILNI');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(resolveApiUrl(url), { credentials: 'include', headers });
  if (!res.ok) {
    throw new ApiError('تعذر تحميل الملف حالياً.', res.status);
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename || 'cv-document';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
}
