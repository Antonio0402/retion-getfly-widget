import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearGetflyCache,
  createAccount,
  getAllMetadata,
  GetflyApiError,
  GetflyConfigError,
  searchAccounts,
} from '@/lib/getfly-client';

describe('getfly-client', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    clearGetflyCache();
    process.env = {
      ...originalEnv,
      GETFLY_BASE_URL: 'https://demo.getflycrm.com/',
      GETFLY_API_KEY: 'test-api-key-30-chars-example0',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('throws GetflyConfigError when env vars are missing', async () => {
    process.env.GETFLY_BASE_URL = '';
    process.env.GETFLY_API_KEY = '';

    await expect(searchAccounts('0909123456')).rejects.toBeInstanceOf(
      GetflyConfigError
    );
  });

  it('sends X-API-KEY header and normalized URL on searchAccounts', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          records: [
            {
              account_id: '13989',
              account_code: 'KH13989',
              account_name: 'Công ty ABC',
            },
          ],
          pagination: { page: 1, total_record: 1, total_page: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await searchAccounts('0909123456');

    expect(result.records).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toBe(
      'https://demo.getflycrm.com/api/v3/accounts?q=0909123456&limit=8&page=1'
    );
    expect(calledInit.headers).toEqual({
      'X-API-KEY': 'test-api-key-30-chars-example0',
      'Content-Type': 'application/json',
    });
  });

  it('clamps searchAccounts limit strictly below 10', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          records: [],
          pagination: { page: 2, total_record: 0, total_page: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    await searchAccounts('0909123456', 25, 2);

    const [calledUrl] = fetchMock.mock.calls[0] as [string];
    expect(calledUrl).toBe(
      'https://demo.getflycrm.com/api/v3/accounts?q=0909123456&limit=9&page=2'
    );
  });

  it('normalizes formatted phone numbers before calling Getfly accounts search', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          records: [],
          pagination: { page: 1, total_record: 0, total_page: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    await searchAccounts('0383 406-591', 8, 1);

    const [calledUrl] = fetchMock.mock.calls[0] as [string];
    expect(calledUrl).toBe(
      'https://demo.getflycrm.com/api/v3/accounts?q=0383406591&limit=8&page=1'
    );
  });

  it('maps HTTP 401 and 400 errors to GetflyApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Unauthorized' }), {
          status: 401,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Invalid field' }), {
          status: 400,
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      createAccount({ account: { account_name: 'Test' } })
    ).rejects.toMatchObject({
      name: 'GetflyApiError',
      status: 401,
    });

    await expect(
      createAccount({ account: { account_name: 'Test' } })
    ).rejects.toBeInstanceOf(GetflyApiError);
  });

  it('caps getAllMetadata concurrency at 2 and deduplicates concurrent calls', async () => {
    let currentInFlight = 0;
    let maxInFlight = 0;

    const fetchMock = vi.fn().mockImplementation(async () => {
      currentInFlight += 1;
      maxInFlight = Math.max(maxInFlight, currentInFlight);
      await new Promise((resolve) => setTimeout(resolve, 10));
      currentInFlight -= 1;
      return new Response(JSON.stringify({ records: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const [first, second] = await Promise.all([
      getAllMetadata(),
      getAllMetadata(),
    ]);

    expect(first.warnings).toEqual([]);
    expect(second.warnings).toEqual([]);
    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});
