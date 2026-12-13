/**
 * API client.
 *
 * The Zustand stores are the seam between the UI and the backend (doc §11):
 * pages keep calling the same store methods, the stores call this instead of
 * mutating mock arrays. Everything here returns `{ success, error }` rather
 * than throwing, so store methods keep the shape the pages already handle.
 */

/**
 * Where the API lives.
 *
 * In dev this is empty, so requests go to the dev server's own origin and Vite
 * proxies them to the backend (see `server.proxy` in vite.config.ts). That
 * single origin is what makes device testing possible: camera and geolocation
 * need https, and an https page cannot call an http API.
 *
 * Set VITE_API_URL to override — needed for a production build, where there is
 * no dev server to proxy anything.
 */
const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
  ?? (import.meta.env.DEV ? '' : 'http://127.0.0.1:8000');

/** Where the JWT lives. Read directly rather than importing authStore, which
 *  would create a cycle (authStore -> api -> authStore). */
export const TOKEN_KEY = 'geoface-token';

/** authStore used to persist the identity alongside the token, which could
 *  drift from it. Drop any leftover blob so it cannot confuse a debugger. */
localStorage.removeItem('geoface-auth');

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  /** HTTP status of a failed request, when one was received. */
  status?: number;
  /** FastAPI's raw `detail` on failure — an object for structured errors such
   *  as /enroll's liveness failure ({ failureReason, expectedSteps, ... }). */
  detail?: unknown;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** FormData for multipart (check-in / enrol); skips JSON encoding. */
  form?: FormData;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const { method = 'GET', body, form } = options;
  const headers: Record<string, string> = {};

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  // Let the browser set Content-Type for FormData so the multipart boundary is correct.
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    // fetch only rejects on network failure, never on a 4xx/5xx.
    return { success: false, error: 'Cannot reach the server. Is the backend running?' };
  }

  if (response.status === 204) return { success: true };

  if (response.status === 401) {
    // The token is gone or expired; drop it so the route guard redirects.
    setToken(null);
  }

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const detail = (payload as { detail?: unknown } | null)?.detail;
    return { success: false, error: normaliseError(detail, response.status), status: response.status, detail };
  }

  return { success: true, data: payload as T };
}

/** FastAPI returns a string for HTTPException and an array for validation errors. */
function normaliseError(detail: unknown, status: number): string {
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object' && 'message' in detail) {
    const message = (detail as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  if (Array.isArray(detail)) {
    const first = detail[0] as { msg?: string } | undefined;
    if (first?.msg) return first.msg;
  }
  return `Request failed (${status})`;
}

/**
 * Fetch a protected image as an object URL.
 *
 * Evidence is served from an authorised endpoint, so it cannot go straight
 * into `<img src>` — a plain img request carries no Authorization header. The
 * caller MUST revoke the returned URL when it is done with it, or the blob
 * stays in memory for the life of the document.
 */
export async function fetchBlobUrl(path: string): Promise<ApiResult<string>> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { headers });
  } catch {
    return { success: false, error: 'Cannot reach the server.' };
  }
  if (response.status === 401) setToken(null);
  if (!response.ok) {
    return { success: false, error: response.status === 404 ? 'Image not found' : 'Could not load image' };
  }
  return { success: true, data: URL.createObjectURL(await response.blob()) };
}

/**
 * Download a protected file, prompting the browser's save dialog.
 *
 * A plain <a download> would hit the endpoint without the Authorization
 * header and get a 401, so the bytes are fetched first and handed to a
 * throwaway anchor. The server's filename is used when it sends one.
 */
export async function downloadFile(path: string, fallbackName: string): Promise<ApiResult<void>> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { headers });
  } catch {
    return { success: false, error: 'Cannot reach the server. Is the backend running?' };
  }
  if (response.status === 401) setToken(null);
  if (!response.ok) {
    let detail: unknown = null;
    try {
      detail = (JSON.parse(await response.text()) as { detail?: unknown }).detail;
    } catch {
      detail = null;
    }
    return { success: false, error: normaliseError(detail, response.status) };
  }

  const disposition = response.headers.get('Content-Disposition') ?? '';
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return { success: true };
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body }),
  postForm: <T>(path: string, form: FormData) => apiRequest<T>(path, { method: 'POST', form }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
};
