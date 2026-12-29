const CACHE_PREFIX = 'retion_getfly_v2:';
const DEFAULT_TTL_MS = 10 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

function storageKey(key: string): string {
  return `${CACHE_PREFIX}${key}`;
}

function readLocalStorage<T>(key: string): CacheEntry<T> | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(storageKey(key));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    // Ignore storage access errors in restricted cross-origin iframes.
    return null;
  }
}

function writeLocalStorage<T>(key: string, entry: CacheEntry<T>): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(storageKey(key), JSON.stringify(entry));
  } catch {
    // Ignore quota or SecurityError in restricted cross-origin iframes.
  }
}

function removeLocalStorage(key: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(storageKey(key));
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Reads a cached value from memory first, then localStorage, respecting TTL.
 */
export function getClientCache<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem) {
    if (now <= mem.expiresAt) {
      return mem.value;
    }
    memoryCache.delete(key);
  }

  const stored = readLocalStorage<T>(key);
  if (stored) {
    if (now <= stored.expiresAt) {
      memoryCache.set(key, stored);
      return stored.value;
    }
    removeLocalStorage(key);
  }

  return null;
}

/**
 * Stores a value in memory and localStorage with a bounded TTL.
 */
export function setClientCache<T>(
  key: string,
  value: T,
  ttlMs = DEFAULT_TTL_MS
): void {
  const entry: CacheEntry<T> = {
    value,
    expiresAt: Date.now() + ttlMs,
  };
  memoryCache.set(key, entry);
  writeLocalStorage(key, entry);
}

/**
 * Clears in-memory and prefixed localStorage cache entries.
 */
export function clearClientCache(): void {
  memoryCache.clear();
  inflightRequests.clear();
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Returns cached data when valid, deduplicates concurrent in-flight requests,
 * and stores results only when `shouldCache(value)` returns true.
 */
export async function fetchWithClientCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS,
  shouldCache: (value: T) => boolean = () => true
): Promise<T> {
  const cached = getClientCache<T>(key);
  if (cached !== null) {
    return cached;
  }

  const existing = inflightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = fetcher()
    .then((value) => {
      if (shouldCache(value)) {
        setClientCache(key, value, ttlMs);
      }
      return value;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, promise);
  return promise;
}
