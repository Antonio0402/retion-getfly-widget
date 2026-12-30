/**
 * In-memory storage for the short-lived Retion-verified bearer session token.
 * Avoids third-party cookies (blocked in cross-origin iframes) and localStorage
 * persistence while attaching Authorization headers to `/api/getfly/*` calls.
 */
let currentSessionToken: string | null = null;

export function setWidgetSessionToken(token: string | null): void {
  const clean = token?.trim() ?? '';
  currentSessionToken = clean || null;
}

export function getWidgetSessionToken(): string | null {
  return currentSessionToken;
}

export function getWidgetAuthHeaders(extra?: HeadersInit): HeadersInit {
  const headers = new Headers(extra);
  if (currentSessionToken) {
    headers.set('Authorization', `Bearer ${currentSessionToken}`);
  }
  return headers;
}
