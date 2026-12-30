import type {
  GetflyAccountDetail,
  GetflyAccountListResponse,
  GetflyAccountType,
  GetflyCampaignListResponse,
  GetflyCampaignRaw,
  GetflyContactInput,
  GetflyCountry,
  GetflyCreatePayload,
  GetflyCustomField,
  GetflyCustomFieldValue,
  GetflyDistrict,
  GetflyIndustry,
  GetflyMetadataBundle,
  GetflyProvince,
  GetflyReferrerInput,
  GetflySource,
  GetflyUpdatePayload,
  GetflyUserItem,
  GetflyUserListResponse,
} from '@/types/getfly';

const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const metadataCache = new Map<string, CacheEntry<unknown>>();
const inflightCache = new Map<string, Promise<unknown>>();

export class GetflyConfigError extends Error {
  public readonly status = 503;

  constructor(
    message = 'Chưa cấu hình GETFLY_BASE_URL hoặc GETFLY_API_KEY trên máy chủ.'
  ) {
    super(message);
    this.name = 'GetflyConfigError';
  }
}

export class GetflyApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'GetflyApiError';
    this.status = status;
    this.details = details;
  }
}

export function clearGetflyCache(): void {
  metadataCache.clear();
  inflightCache.clear();
}

export function getGetflyConfig(): { baseUrl: string; apiKey: string } {
  const rawBaseUrl = process.env.GETFLY_BASE_URL?.trim() ?? '';
  const apiKey = process.env.GETFLY_API_KEY?.trim() ?? '';

  if (!rawBaseUrl || !apiKey) {
    throw new GetflyConfigError();
  }

  return {
    baseUrl: rawBaseUrl.replace(/\/+$/, ''),
    apiKey,
  };
}

function getCached<T>(key: string): T | null {
  const entry = metadataCache.get(key);
  if (!entry) {
    return null;
  }
  if (Date.now() > entry.expiresAt) {
    metadataCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  metadataCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function mapHttpErrorMessage(status: number, fallbackMessage?: string): string {
  switch (status) {
    case 400:
      return fallbackMessage || 'Dữ liệu gửi sang Getfly CRM không hợp lệ (400).';
    case 401:
      return 'Getfly API Key không hợp lệ hoặc bị thiếu (401).';
    case 403:
      return 'Getfly CRM từ chối quyền truy cập phương thức này (403).';
    case 404:
      return 'Không tìm thấy tài nguyên yêu cầu trên Getfly CRM (404).';
    case 500:
      return 'Hệ thống Getfly CRM đang gặp lỗi máy chủ (500).';
    default:
      return fallbackMessage || `Lỗi kết nối Getfly CRM (HTTP ${status}).`;
  }
}

async function getflyRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<T> {
  const { baseUrl, apiKey } = getGetflyConfig();
  const proxyKey = process.env.GETFLY_CF_PROXY_KEY?.trim() ?? '';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}/api/v3${normalizedPath}`;
  const headers: Record<string, string> = {
    'X-API-KEY': apiKey,
    'Content-Type': 'application/json',
  };
  if (proxyKey) {
    headers['X-Widget-Proxy-Key'] = proxyKey;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError');
    throw new GetflyApiError(
      isTimeout
        ? 'Hết thời gian chờ phản hồi từ Getfly CRM.'
        : 'Không thể kết nối tới máy chủ Getfly CRM.',
      502,
      error instanceof Error ? error.message : String(error)
    );
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  if (!response.ok) {
    const serverMessage =
      parsed &&
      typeof parsed === 'object' &&
      'message' in parsed &&
      typeof (parsed as { message?: unknown }).message === 'string'
        ? (parsed as { message: string }).message
        : undefined;

    throw new GetflyApiError(
      mapHttpErrorMessage(response.status, serverMessage),
      response.status,
      parsed
    );
  }

  return parsed as T;
}

async function getCachedArray<T>(key: string, path: string): Promise<T[]> {
  const cached = getCached<T[]>(key);
  if (cached) {
    return cached;
  }

  const existing = inflightCache.get(key) as Promise<T[]> | undefined;
  if (existing) {
    return existing;
  }

  const requestPromise = (async () => {
    let data: unknown;
    try {
      data = await getflyRequest<unknown>(path);
    } catch (error) {
      if (error instanceof GetflyApiError && error.status === 502) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        data = await getflyRequest<unknown>(path);
      } else {
        throw error;
      }
    }

    let items: T[] = [];
    if (Array.isArray(data)) {
      items = data as T[];
    } else if (
      data &&
      typeof data === 'object' &&
      'records' in data &&
      Array.isArray((data as { records?: unknown }).records)
    ) {
      items = (data as { records: T[] }).records;
    } else if (
      data &&
      typeof data === 'object' &&
      'data' in data &&
      Array.isArray((data as { data?: unknown }).data)
    ) {
      items = (data as { data: T[] }).data;
    }

    setCached(key, items);
    return items;
  })().finally(() => {
    inflightCache.delete(key);
  });

  inflightCache.set(key, requestPromise);
  return requestPromise;
}

export async function searchAccounts(
  phone: string,
  limit = 8,
  page = 1
): Promise<GetflyAccountListResponse> {
  const normalizedPhone = phone.trim().replace(/[\s().-]+/g, '');
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 9);
  const safePage = Math.max(Math.trunc(page) || 1, 1);
  const params = new URLSearchParams({
    q: normalizedPhone,
    limit: String(safeLimit),
    page: String(safePage),
  });
  const result = await getflyRequest<GetflyAccountListResponse>(
    `/accounts?${params.toString()}`
  );
  return {
    records: Array.isArray(result?.records) ? result.records : [],
    pagination: result?.pagination ?? {
      page: safePage,
      total_record: 0,
      total_page: 0,
    },
  };
}

export async function getAccountDetail(
  id: string,
  customFieldList?: string[]
): Promise<GetflyAccountDetail> {
  const cleanId = id.trim();
  const query =
    customFieldList && customFieldList.length > 0
      ? `?custom_field_list=${encodeURIComponent(customFieldList.join(','))}`
      : '';
  return getflyRequest<GetflyAccountDetail>(
    `/account/${encodeURIComponent(cleanId)}${query}`
  );
}

export async function createAccount(
  payload: GetflyCreatePayload
): Promise<unknown> {
  return getflyRequest<unknown>('/account', {
    method: 'POST',
    body: payload,
  });
}

export async function updateAccount(
  id: string,
  payload: GetflyUpdatePayload
): Promise<unknown> {
  const cleanId = id.trim();
  return getflyRequest<unknown>(`/account/${encodeURIComponent(cleanId)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function getProvinces(countryId: string): Promise<GetflyProvince[]> {
  const cleanCountryId = countryId.trim();
  if (!cleanCountryId) {
    return [];
  }
  return getCachedArray<GetflyProvince>(
    `provinces:${cleanCountryId}`,
    `/configs/provinces?country_id=${encodeURIComponent(cleanCountryId)}`
  );
}

export async function getDistricts(
  provinceId: string
): Promise<GetflyDistrict[]> {
  const cleanProvinceId = provinceId.trim();
  if (!cleanProvinceId) {
    return [];
  }
  return getCachedArray<GetflyDistrict>(
    `districts:${cleanProvinceId}`,
    `/configs/districts?province_id=${encodeURIComponent(cleanProvinceId)}`
  );
}

async function getRawCampaigns(): Promise<GetflyCampaignRaw[]> {
  return getCachedArray<GetflyCampaignRaw>('campaigns', '/campaigns');
}

/**
 * Returns paginated campaigns strictly below 10 per page with `token_api`
 * stripped so campaign secrets never leave the server.
 */
export async function listPublicCampaigns(
  q = '',
  limit = 8,
  page = 1
): Promise<GetflyCampaignListResponse> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 9);
  const safePage = Math.max(Math.trunc(page) || 1, 1);
  const normalizedQuery = q.trim().toLowerCase();

  const rawCampaigns = await getRawCampaigns();
  const filtered = normalizedQuery
    ? rawCampaigns.filter(
        (item) =>
          item.campaign_name.toLowerCase().includes(normalizedQuery) ||
          String(item.campaign_id).toLowerCase().includes(normalizedQuery)
      )
    : rawCampaigns;

  const totalRecord = filtered.length;
  const totalPage = totalRecord > 0 ? Math.ceil(totalRecord / safeLimit) : 0;
  const offset = (safePage - 1) * safeLimit;
  const pageItems = filtered.slice(offset, offset + safeLimit).map((item) => ({
    campaign_id: String(item.campaign_id),
    campaign_name: item.campaign_name,
    description: item.description ?? null,
    start_date: item.start_date ?? null,
    end_date: item.end_date ?? null,
  }));

  return {
    records: pageItems,
    pagination: {
      page: safePage,
      total_record: totalRecord,
      total_page: totalPage,
    },
  };
}

export interface CreateOpportunityInput {
  campaign_id: string;
  account: GetflyCreatePayload['account'] | GetflyUpdatePayload['account'];
  contacts?: GetflyContactInput[];
  referrer?: GetflyReferrerInput;
  custom_fields?: Record<string, GetflyCustomFieldValue>;
}

/**
 * Enrolls a customer into a Getfly campaign via POST /api/v3/opportunity,
 * resolving `token_api` strictly on the server from the cached campaign list.
 */
export async function createOpportunity(
  payload: CreateOpportunityInput
): Promise<unknown> {
  const cleanCampaignId = payload.campaign_id.trim();
  const rawCampaigns = await getRawCampaigns();
  const campaign = rawCampaigns.find(
    (item) => String(item.campaign_id) === cleanCampaignId
  );

  if (!campaign || !campaign.token_api?.trim()) {
    throw new GetflyApiError(
      'Không tìm thấy chiến dịch hợp lệ trên Getfly CRM.',
      400
    );
  }

  const accountRecord: Record<string, unknown> = { ...payload.account };
  if ('industry_id' in accountRecord && accountRecord.industry_id !== undefined) {
    accountRecord.industry = accountRecord.industry_id;
    delete accountRecord.industry_id;
  }

  const opportunityBody: Record<string, unknown> = {
    account: accountRecord,
    opportunity: {
      token_api: campaign.token_api.trim(),
    },
  };

  if (payload.contacts && payload.contacts.length > 0) {
    opportunityBody.contacts = payload.contacts.map((contact) => ({
      ...(contact.contact_id ? { contact_id: contact.contact_id } : {}),
      first_name: contact.first_name,
      ...(contact.email ? { email: contact.email } : {}),
      ...(contact.phone_home ? { phone_mobile: contact.phone_home } : {}),
      ...(contact.title ? { title: contact.title } : {}),
    }));
  }

  if (payload.custom_fields && Object.keys(payload.custom_fields).length > 0) {
    opportunityBody.custom_fields = payload.custom_fields;
  }

  if (
    payload.referrer &&
    (payload.referrer.utm_source || payload.referrer.utm_campaign)
  ) {
    opportunityBody.referer = payload.referrer;
  }

  return getflyRequest<unknown>('/opportunity', {
    method: 'POST',
    body: opportunityBody,
  });
}

/**
 * Returns paginated Getfly staff users (limit clamped below 10) for assigning
 * or changing the manager of an existing customer.
 */
export async function listUsers(
  q = '',
  limit = 8,
  page = 1
): Promise<GetflyUserListResponse> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 9);
  const safePage = Math.max(Math.trunc(page) || 1, 1);
  const normalizedQuery = q.trim().toLowerCase();

  const rawUsers = await getCachedArray<GetflyUserItem>('users', '/users');
  const filtered = normalizedQuery
    ? rawUsers.filter((user) => {
        const name = (user.name ?? '').toLowerCase();
        const dept = (user.dept_name ?? '').toLowerCase();
        const email = (user.email ?? '').toLowerCase();
        const id = String(user.id ?? '').toLowerCase();
        return (
          name.includes(normalizedQuery) ||
          dept.includes(normalizedQuery) ||
          email.includes(normalizedQuery) ||
          id.includes(normalizedQuery)
        );
      })
    : rawUsers;

  const totalRecord = filtered.length;
  const totalPage = totalRecord > 0 ? Math.ceil(totalRecord / safeLimit) : 0;
  const offset = (safePage - 1) * safeLimit;
  const pageItems = filtered.slice(offset, offset + safeLimit).map((user) => ({
    id: String(user.id),
    name: (user.name ?? '').trim(),
    dept_id: user.dept_id ?? null,
    dept_name: user.dept_name ? user.dept_name.trim() : null,
    email: user.email ? user.email.trim() : null,
    mobile: user.mobile ? user.mobile.trim() : null,
  }));

  return {
    records: pageItems,
    pagination: {
      page: safePage,
      total_record: totalRecord,
      total_page: totalPage,
    },
  };
}

/**
 * Changes the assigned manager of an existing Getfly customer via
 * POST /api/v3/account/{ID}/manager. Pass `0` to unassign the customer.
 */
export async function changeAccountManager(
  accountId: string,
  accountManagerId: number
): Promise<unknown> {
  const cleanAccountId = accountId.trim();
  const safeManagerId = Math.max(Math.trunc(accountManagerId), 0);
  return getflyRequest<unknown>(
    `/account/${encodeURIComponent(cleanAccountId)}/manager`,
    {
      method: 'POST',
      body: {
        account_manager: safeManagerId,
      },
    }
  );
}

export async function getAllMetadata(): Promise<GetflyMetadataBundle> {
  // Fetch in sequential pairs (max concurrency 2) to avoid Getfly API bursts.
  const [typesRes, industriesRes] = await Promise.allSettled([
    getCachedArray<GetflyAccountType>('types', '/account/types'),
    getCachedArray<GetflyIndustry>('industries', '/account/industries'),
  ]);
  const [fieldsRes, countriesRes] = await Promise.allSettled([
    getCachedArray<GetflyCustomField>(
      'custom_fields',
      '/account/custom_fields'
    ),
    getCachedArray<GetflyCountry>('countries', '/configs/countries'),
  ]);
  const [sourcesRes] = await Promise.allSettled([
    getCachedArray<GetflySource>('sources', '/account/account_sources'),
  ]);

  const warnings: string[] = [];

  const unwrap = <T>(
    result: PromiseSettledResult<T[]>,
    label: string
  ): T[] => {
    if (result.status === 'fulfilled') {
      return result.value;
    }
    if (result.reason instanceof GetflyConfigError) {
      throw result.reason;
    }
    const reasonMsg =
      result.reason instanceof Error
        ? result.reason.message
        : 'Không tải được dữ liệu';
    warnings.push(`${label}: ${reasonMsg}`);
    return [];
  };

  return {
    types: unwrap(typesRes, 'Nhóm khách hàng'),
    industries: unwrap(industriesRes, 'Ngành kinh doanh'),
    sources: unwrap(sourcesRes, 'Nguồn khách hàng'),
    customFields: unwrap(fieldsRes, 'Trường tùy chỉnh'),
    countries: unwrap(countriesRes, 'Quốc gia'),
    warnings,
  };
}
