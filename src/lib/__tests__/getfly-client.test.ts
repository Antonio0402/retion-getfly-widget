import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changeAccountManager,
  clearGetflyCache,
  createAccount,
  createOpportunity,
  getAllMetadata,
  GetflyApiError,
  GetflyConfigError,
  listPublicCampaigns,
  listUsers,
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
      createAccount({ account: { account_name: 'Test', relation_id: '1' } })
    ).rejects.toMatchObject({
      name: 'GetflyApiError',
      status: 401,
    });

    await expect(
      createAccount({ account: { account_name: 'Test', relation_id: '1' } })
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
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('lists public campaigns via GET, filters by query, clamps limit below 10, and strips token_api', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            campaign_id: '1',
            campaign_name: 'Chiến dịch Nâng Mũi',
            token_api: 'secret-token-1',
            description: 'Desc 1',
          },
          {
            campaign_id: '2',
            campaign_name: 'Chiến dịch Nha Khoa',
            token_api: 'secret-token-2',
            description: 'Desc 2',
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await listPublicCampaigns('nâng mũi', 50, 1);

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toBe('https://demo.getflycrm.com/api/v3/campaigns');
    expect(calledInit.method).toBe('GET');
    expect(result.records).toEqual([
      {
        campaign_id: '1',
        campaign_name: 'Chiến dịch Nâng Mũi',
        description: 'Desc 1',
        start_date: null,
        end_date: null,
      },
    ]);
    expect('token_api' in result.records[0]).toBe(false);
    expect(result.pagination).toEqual({
      page: 1,
      total_record: 1,
      total_page: 1,
    });
  });

  it('creates an opportunity using server-resolved token_api and phone_mobile contacts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              campaign_id: '42',
              campaign_name: 'Lead Facebook',
              token_api: 'camp-secret-42',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'success' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    await createOpportunity({
      campaign_id: '42',
      account: {
        account_name: 'Nguyễn Văn A',
        phone_office: '0909123456',
        relation_id: '1',
      },
      contacts: [
        {
          first_name: 'Trần B',
          phone_home: '0911222333',
          email: 'b@example.com',
        },
      ],
      referrer: { utm_source: 'facebook', utm_campaign: 'ad_1' },
      custom_fields: { mo_ta_nhu_cau: 'Tư vấn' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [oppUrl, oppInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(oppUrl).toBe('https://demo.getflycrm.com/api/v3/opportunity');
    expect(oppInit.method).toBe('POST');
    expect(JSON.parse(String(oppInit.body))).toEqual({
      account: {
        account_name: 'Nguyễn Văn A',
        phone_office: '0909123456',
        relation_id: '1',
      },
      opportunity: { token_api: 'camp-secret-42' },
      contacts: [
        {
          first_name: 'Trần B',
          phone_mobile: '0911222333',
          email: 'b@example.com',
        },
      ],
      custom_fields: { mo_ta_nhu_cau: 'Tư vấn' },
      referer: { utm_source: 'facebook', utm_campaign: 'ad_1' },
    });
  });

  it('lists Getfly users via GET, filters by name/dept, and clamps limit below 10', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: '11',
            name: ' Nguyễn Sương ',
            dept_id: '3',
            dept_name: 'MARKETING',
            email: 'suong@jw.vn ',
            mobile: '',
          },
          {
            id: '12',
            name: 'Nguyễn Hoàng Hà Phương',
            dept_id: '4',
            dept_name: 'CHĂM SÓC KHÁCH HÀNG',
            email: 'phuong@jw.vn',
            mobile: '0909111222',
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const byName = await listUsers('sương', 50, 1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toBe('https://demo.getflycrm.com/api/v3/users');
    expect(calledInit.method).toBe('GET');
    expect(byName.records).toEqual([
      {
        id: '11',
        name: 'Nguyễn Sương',
        dept_id: '3',
        dept_name: 'MARKETING',
        email: 'suong@jw.vn',
        mobile: null,
      },
    ]);

    const byDept = await listUsers('chăm sóc', 5, 1);
    expect(byDept.records).toHaveLength(1);
    expect(byDept.records[0].id).toBe('12');
    expect(byDept.pagination).toEqual({
      page: 1,
      total_record: 1,
      total_page: 1,
    });
  });

  it('changes account manager and supports unassigning with 0', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ message: 'success' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await changeAccountManager('13', 20);
    await changeAccountManager('13', 0);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [firstUrl, firstInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(firstUrl).toBe('https://demo.getflycrm.com/api/v3/account/13/manager');
    expect(firstInit.method).toBe('POST');
    expect(JSON.parse(String(firstInit.body))).toEqual({ account_manager: 20 });

    const [, secondInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(secondInit.body))).toEqual({ account_manager: 0 });
  });

  it('sends X-Widget-Proxy-Key header only when GETFLY_CF_PROXY_KEY is configured', async () => {
    process.env.GETFLY_CF_PROXY_KEY = 'cf-proxy-secret-xyz';
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ records: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await searchAccounts('0383406591');
    const [, withKeyInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(withKeyInit.headers).toEqual({
      'X-API-KEY': 'test-api-key-30-chars-example0',
      'Content-Type': 'application/json',
      'X-Widget-Proxy-Key': 'cf-proxy-secret-xyz',
    });

    process.env.GETFLY_CF_PROXY_KEY = '';
    await searchAccounts('0383406591');
    const [, withoutKeyInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(withoutKeyInit.headers).toEqual({
      'X-API-KEY': 'test-api-key-30-chars-example0',
      'Content-Type': 'application/json',
    });
  });
});
