/**
 * Typed HTTP error wrapper for TanStack Query retry and UI error handling.
 */
export class ApiClientError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

/**
 * Retries transient server/network failures at most once while avoiding
 * pointless retries on 4xx validation/auth errors or 503 missing-config errors.
 */
export function shouldRetryQuery(
  failureCount: number,
  error: unknown
): boolean {
  if (failureCount >= 1) {
    return false;
  }
  if (
    error instanceof ApiClientError &&
    (error.status < 500 || error.status === 503)
  ) {
    return false;
  }
  return true;
}

/**
 * Centralized query key factory for all client-side TanStack Query caches.
 */
export const queryKeys = {
  health: ['health'] as const,
  metadata: ['getfly', 'metadata'] as const,
  locations: {
    provinces: (countryId: string) =>
      ['getfly', 'locations', 'provinces', countryId] as const,
    districts: (provinceId: string) =>
      ['getfly', 'locations', 'districts', provinceId] as const,
  },
  accounts: {
    all: ['getfly', 'accounts'] as const,
    search: (phone: string, page: number, limit: number) =>
      ['getfly', 'accounts', 'search', phone, page, limit] as const,
    detail: (accountId: string, customFieldList: string) =>
      ['getfly', 'accounts', 'detail', accountId, customFieldList] as const,
  },
  campaigns: {
    list: (q: string, page: number, limit: number) =>
      ['getfly', 'campaigns', q, page, limit] as const,
  },
  users: {
    list: (q: string, page: number, limit: number) =>
      ['getfly', 'users', q, page, limit] as const,
  },
  retion: {
    resolve: (compositeKey: string) =>
      ['retion', 'resolve', compositeKey] as const,
  },
};
