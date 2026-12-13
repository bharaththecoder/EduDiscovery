import { Capacitor } from '@capacitor/core';

const DEFAULT_NATIVE_API_BASE = 'https://edu-discovery.vercel.app';

/**
 * Resolve the base URL for backend `/api/*` requests.
 * - On web (Vercel / Vite dev proxy), returns '' so relative `/api/...` paths work.
 * - On Capacitor native platforms (`https://localhost`), routes to the production Vercel API
 *   or `VITE_API_BASE_URL` if configured.
 */
export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  try {
    if (Capacitor.isNativePlatform()) {
      return DEFAULT_NATIVE_API_BASE;
    }
  } catch {
    // Fallback for non-browser / test environments
  }
  return '';
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(resolveApiUrl(path), init);
}
