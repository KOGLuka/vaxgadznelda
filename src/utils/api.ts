const LS_API_BASE_KEY = 'study_api_base_url';

const PLACEHOLDER_HOST_RE =
  /(?:^|\.)(?:example\.com|example\.org|example\.net|yourdomain\.com|your-domain\.com|your-subdomain\.workers\.dev)$/i;
const PLACEHOLDER_VALUE_RE = /^(?:MY_|YOUR_|<|\[)/i;

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '/' || PLACEHOLDER_VALUE_RE.test(trimmed)) return '';
  if (/your-worker|your-subdomain|your-site|placeholder/i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (PLACEHOLDER_HOST_RE.test(parsed.hostname.toLowerCase())) {
      return '';
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return parsed.origin + (cleanPath === '/' ? '' : cleanPath);
  } catch {
    return '';
  }
}

export function getApiBaseUrl(): string {
  try {
    const saved = localStorage.getItem(LS_API_BASE_KEY);
    if (saved && saved.trim()) {
      const normalized = normalizeBaseUrl(saved);
      if (normalized) return normalized;
      // Clear stale/placeholder saved value so same-origin /api/* works reliably
      localStorage.removeItem(LS_API_BASE_KEY);
    }
  } catch {
    // ignore storage access issues
  }
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
      ? String(import.meta.env.VITE_API_URL)
      : '';
  return normalizeBaseUrl(envUrl);
}

export function setApiBaseUrl(rawUrl: string): string {
  const normalized = normalizeBaseUrl(rawUrl);
  try {
    if (normalized) {
      localStorage.setItem(LS_API_BASE_KEY, normalized);
    } else {
      localStorage.removeItem(LS_API_BASE_KEY);
    }
  } catch {
    // ignore
  }
  return normalized;
}

export function apiUrl(path: string): string {
  if (!path) return path;
  if (/^(https?:|blob:|data:)/i.test(path)) {
    return path;
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}

let inMemoryAuthToken = '';

export function setAuthToken(token: string) {
  inMemoryAuthToken = (token || '').trim();
  try {
    sessionStorage.removeItem('bssa_session_token');
  } catch {
    // ignore
  }
}

export function getAuthToken(): string {
  return inMemoryAuthToken;
}

export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }
  if (!headers.has('Authorization') && inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  return fetch(apiUrl(path), {
    ...init,
    credentials: init.credentials ?? 'include',
    headers,
  });
}

export async function readJsonSafe<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
