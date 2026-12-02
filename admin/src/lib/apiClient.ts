import type { MediaAsset } from '../types/admin';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

let inMemoryAccessToken: string | null = null;
let inMemoryCsrfToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status = 500, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setCsrfToken(token: string | null) {
  inMemoryCsrfToken = token;
}

export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/uploads/') || url.startsWith('/api/')) {
    return API_BASE ? `${API_BASE}${url}` : url;
  }
  return url;
}

export function isSafeHref(href?: string | null): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfToken(): Promise<string | null> {
  const cookieToken = readCookie('XSRF-TOKEN');
  if (cookieToken) {
    inMemoryCsrfToken = cookieToken;
    return cookieToken;
  }
  if (inMemoryCsrfToken) return inMemoryCsrfToken;

  try {
    const res = await fetch(buildApiUrl('/api/auth/csrf-token'), {
      method: 'GET',
      credentials: 'include',
    });
    if (res.ok) {
      const json = await res.json();
      const token = json?.data?.csrfToken || readCookie('XSRF-TOKEN') || null;
      inMemoryCsrfToken = token;
      return token;
    }
  } catch {
    // Let subsequent call surface network error cleanly
  }
  return null;
}

export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const csrf = await ensureCsrfToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (csrf) headers['X-CSRF-Token'] = csrf;

      const res = await fetch(buildApiUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers,
      });

      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }

      const json = await res.json();
      const nextToken = json?.data?.accessToken || null;
      const nextCsrf = json?.data?.csrfToken || readCookie('XSRF-TOKEN');
      inMemoryAccessToken = nextToken;
      if (nextCsrf) inMemoryCsrfToken = nextCsrf;
      return nextToken;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const AUTH_SKIP_RETRY = [
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
];

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (inMemoryAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  if (MUTATING_METHODS.has(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }

  const response = await fetch(buildApiUrl(path), {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const shouldTryRefresh =
    response.status === 401 &&
    !options.skipAuthRefresh &&
    !AUTH_SKIP_RETRY.some((prefix) => path.startsWith(prefix));

  if (shouldTryRefresh) {
    const newToken = await refreshAccessTokenSingleFlight();
    if (newToken) {
      const retryHeaders = new Headers(options.headers || {});
      if (!(options.body instanceof FormData) && !retryHeaders.has('Content-Type')) {
        retryHeaders.set('Content-Type', 'application/json');
      }
      retryHeaders.set('Authorization', `Bearer ${newToken}`);
      if (MUTATING_METHODS.has(method)) {
        const csrf = await ensureCsrfToken();
        if (csrf) retryHeaders.set('X-CSRF-Token', csrf);
      }

      const retryRes = await fetch(buildApiUrl(path), {
        ...options,
        method,
        headers: retryHeaders,
        credentials: 'include',
      });
      return parseApiResponse<T>(retryRes);
    }

    if (unauthorizedHandler) unauthorizedHandler();
  }

  return parseApiResponse<T>(response);
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let parsed: { success?: boolean; data?: T; message?: string; errors?: unknown } | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    throw new ApiError(
      parsed?.message || `Request failed with status ${res.status}`,
      res.status,
      parsed?.data ?? parsed?.errors
    );
  }

  if (parsed && typeof parsed === 'object' && 'data' in parsed) {
    return parsed.data as T;
  }
  return (parsed as unknown as T) ?? (undefined as T);
}

export async function uploadMediaWithProgress(
  files: File[],
  options: { folder?: string; alt?: string; onProgress?: (percent: number) => void } = {}
): Promise<MediaAsset[]> {
  const csrf = await ensureCsrfToken();

  const runUpload = (token: string | null) =>
    new Promise<MediaAsset[]>((resolve, reject) => {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));
      formData.append('folder', options.folder || 'general');
      if (options.alt) formData.append('alt', options.alt);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', buildApiUrl('/api/admin/media'), true);
      xhr.withCredentials = true;

      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      if (csrf) xhr.setRequestHeader('X-CSRF-Token', csrf);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && options.onProgress) {
          options.onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };

      xhr.onload = () => {
        try {
          const json = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          if (xhr.status >= 200 && xhr.status < 300) {
            options.onProgress?.(100);
            resolve((json?.data?.items || []) as MediaAsset[]);
          } else {
            reject(new ApiError(json?.message || `Upload failed (${xhr.status})`, xhr.status, json?.data));
          }
        } catch {
          reject(new ApiError(`Upload failed (${xhr.status})`, xhr.status));
        }
      };

      xhr.onerror = () => reject(new ApiError('Network error while uploading file', 0));
      xhr.send(formData);
    });

  try {
    return await runUpload(inMemoryAccessToken);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      const refreshed = await refreshAccessTokenSingleFlight();
      if (refreshed) return runUpload(refreshed);
      if (unauthorizedHandler) unauthorizedHandler();
    }
    throw err;
  }
}

export async function downloadProtectedFile(path: string, fallbackFilename: string): Promise<void> {
  const headers = new Headers();
  if (inMemoryAccessToken) headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);

  let res = await fetch(buildApiUrl(path), {
    method: 'GET',
    headers,
    credentials: 'include',
  });

  if (res.status === 401) {
    const refreshed = await refreshAccessTokenSingleFlight();
    if (refreshed) {
      headers.set('Authorization', `Bearer ${refreshed}`);
      res = await fetch(buildApiUrl(path), {
        method: 'GET',
        headers,
        credentials: 'include',
      });
    } else if (unauthorizedHandler) {
      unauthorizedHandler();
      throw new ApiError('Session expired', 401);
    }
  }

  if (!res.ok) {
    throw new ApiError(`Export failed (${res.status})`, res.status);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
}
