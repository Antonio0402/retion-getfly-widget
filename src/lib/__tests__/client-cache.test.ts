import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearClientCache,
  fetchWithClientCache,
  getClientCache,
  setClientCache,
} from '@/lib/client-cache';

describe('client-cache', () => {
  beforeEach(() => {
    clearClientCache();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-29T00:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    clearClientCache();
  });

  it('returns cached value before TTL expires and null after expiry', () => {
    setClientCache('metadata', { ok: true }, 1000);

    expect(getClientCache<{ ok: boolean }>('metadata')).toEqual({ ok: true });

    vi.advanceTimersByTime(1001);
    expect(getClientCache<{ ok: boolean }>('metadata')).toBeNull();
  });

  it('deduplicates fetcher calls inside fetchWithClientCache while valid', async () => {
    const fetcher = vi.fn().mockResolvedValue(['HCM', 'HN']);

    const first = await fetchWithClientCache('provinces:1', fetcher, 5000);
    const second = await fetchWithClientCache('provinces:1', fetcher, 5000);

    expect(first).toEqual(['HCM', 'HN']);
    expect(second).toEqual(['HCM', 'HN']);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('falls back to memory cache when localStorage throws SecurityError', () => {
    const originalWindow = globalThis.window;
    const throwingStorage = {
      getItem: vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      }),
      setItem: vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      }),
      removeItem: vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      }),
      key: vi.fn(() => null),
      length: 0,
    };

    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: throwingStorage },
      configurable: true,
    });

    try {
      setClientCache('districts:10', [{ id: '1' }], 5000);
      expect(getClientCache<Array<{ id: string }>>('districts:10')).toEqual([
        { id: '1' },
      ]);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it('skips caching when shouldCache returns false', async () => {
    const fetcher = vi.fn().mockResolvedValue({ warnings: ['timeout'] });

    await fetchWithClientCache<{ warnings: string[] }>(
      'metadata',
      fetcher,
      5000,
      (value) => value.warnings.length === 0
    );
    await fetchWithClientCache<{ warnings: string[] }>(
      'metadata',
      fetcher,
      5000,
      (value) => value.warnings.length === 0
    );

    expect(getClientCache('metadata')).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent in-flight fetcher calls for the same key', async () => {
    let resolveFetcher!: (value: string[]) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<string[]>((resolve) => {
          resolveFetcher = resolve;
        })
    );

    const p1 = fetchWithClientCache('countries', fetcher, 5000);
    const p2 = fetchWithClientCache('countries', fetcher, 5000);

    resolveFetcher(['VN']);
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(r1).toEqual(['VN']);
    expect(r2).toEqual(['VN']);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
