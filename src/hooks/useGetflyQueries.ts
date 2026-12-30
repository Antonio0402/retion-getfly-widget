'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { fetchWithClientCache } from '@/lib/client-cache';
import { ApiClientError, queryKeys } from '@/lib/query-keys';
import { getWidgetAuthHeaders } from '@/lib/widget-session-client';
import type {
  GetflyAccountDetail,
  GetflyAccountListResponse,
  GetflyCampaignListResponse,
  GetflyCreatePayload,
  GetflyDistrict,
  GetflyMetadataBundle,
  GetflyProvince,
  GetflyUpdatePayload,
  GetflyUserListResponse,
} from '@/types/getfly';

export const HEALTH_CACHE_TTL_MS = 60 * 1000;
export const METADATA_CACHE_TTL_MS = 10 * 60 * 1000;
export const LOCATION_CACHE_TTL_MS = 10 * 60 * 1000;
export const SEARCH_PAGE_LIMIT = 8;

export interface HealthStatus {
  ok: boolean;
  getflyConfigured: boolean;
  requiresPasscode: boolean;
}

export interface GetflyMetadataPayload {
  metadata: GetflyMetadataBundle;
  baseUrl: string | null;
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  return (await response.json().catch(() => null)) as T | null;
}

/**
 * Fetches minimal server health status (no sensitive URLs or secrets exposed).
 */
export function useHealthQuery() {
  return useQuery({
    queryKey: queryKeys.health,
    staleTime: HEALTH_CACHE_TTL_MS,
    queryFn: async (): Promise<HealthStatus> =>
      fetchWithClientCache<HealthStatus>(
        'health',
        async () => {
          const res = await fetch('/api/health');
          const json = await parseJsonSafe<HealthStatus & { error?: string }>(
            res
          );
          if (!res.ok || !json) {
            throw new ApiClientError(
              json?.error ?? `Không kiểm tra được trạng thái (HTTP ${res.status}).`,
              res.status
            );
          }
          return json;
        },
        HEALTH_CACHE_TTL_MS
      ),
  });
}

/**
 * Fetches Getfly metadata (authenticated) in parallel with health check.
 * Partial responses containing warnings are never persisted in localStorage.
 */
export function useGetflyMetadataQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.metadata,
    enabled,
    staleTime: METADATA_CACHE_TTL_MS,
    queryFn: async (): Promise<GetflyMetadataPayload> =>
      fetchWithClientCache<GetflyMetadataPayload>(
        'metadata',
        async () => {
          const res = await fetch('/api/getfly/metadata', {
            headers: getWidgetAuthHeaders(),
          });
          const json = await parseJsonSafe<{
            ok?: boolean;
            data?: GetflyMetadataBundle;
            baseUrl?: string | null;
            error?: string;
          }>(res);
          if (!res.ok || !json?.ok || !json.data) {
            throw new ApiClientError(
              json?.error ?? `Không tải được danh mục Getfly (HTTP ${res.status}).`,
              res.status
            );
          }
          return {
            metadata: json.data,
            baseUrl: json.baseUrl ?? null,
          };
        },
        METADATA_CACHE_TTL_MS,
        (payload) => payload.metadata.warnings.length === 0
      ),
  });
}

/**
 * Fetches provinces for the selected country with a 10m client cache.
 */
export function useGetflyProvincesQuery(countryId: string) {
  const cleanId = countryId.trim();
  return useQuery({
    queryKey: queryKeys.locations.provinces(cleanId),
    enabled: Boolean(cleanId),
    staleTime: LOCATION_CACHE_TTL_MS,
    queryFn: async (): Promise<GetflyProvince[]> =>
      fetchWithClientCache<GetflyProvince[]>(
        `provinces:${cleanId}`,
        async () => {
          const res = await fetch(
            `/api/getfly/locations?country_id=${encodeURIComponent(cleanId)}`,
            { headers: getWidgetAuthHeaders() }
          );
          const json = await parseJsonSafe<{
            ok?: boolean;
            items?: GetflyProvince[];
            error?: string;
          }>(res);
          if (!res.ok || !json?.ok || !Array.isArray(json.items)) {
            throw new ApiClientError(
              json?.error ?? `Không tải được danh sách tỉnh/TP (HTTP ${res.status}).`,
              res.status
            );
          }
          return json.items;
        },
        LOCATION_CACHE_TTL_MS
      ),
  });
}

/**
 * Fetches districts for the selected province with a 10m client cache.
 */
export function useGetflyDistrictsQuery(provinceId: string) {
  const cleanId = provinceId.trim();
  return useQuery({
    queryKey: queryKeys.locations.districts(cleanId),
    enabled: Boolean(cleanId),
    staleTime: LOCATION_CACHE_TTL_MS,
    queryFn: async (): Promise<GetflyDistrict[]> =>
      fetchWithClientCache<GetflyDistrict[]>(
        `districts:${cleanId}`,
        async () => {
          const res = await fetch(
            `/api/getfly/locations?province_id=${encodeURIComponent(cleanId)}`,
            { headers: getWidgetAuthHeaders() }
          );
          const json = await parseJsonSafe<{
            ok?: boolean;
            items?: GetflyDistrict[];
            error?: string;
          }>(res);
          if (!res.ok || !json?.ok || !Array.isArray(json.items)) {
            throw new ApiClientError(
              json?.error ?? `Không tải được danh sách quận/huyện (HTTP ${res.status}).`,
              res.status
            );
          }
          return json.items;
        },
        LOCATION_CACHE_TTL_MS
      ),
  });
}

/**
 * Searches Getfly accounts strictly by phone number with limit clamped below 10.
 */
export function useGetflyAccountSearchQuery(params: {
  phone: string;
  page: number;
  limit?: number;
  enabled?: boolean;
}) {
  const cleanPhone = params.phone.trim();
  const safeLimit = Math.min(
    Math.max(Math.trunc(params.limit ?? SEARCH_PAGE_LIMIT) || SEARCH_PAGE_LIMIT, 1),
    9
  );
  const safePage = Math.max(Math.trunc(params.page) || 1, 1);

  return useQuery({
    queryKey: queryKeys.accounts.search(cleanPhone, safePage, safeLimit),
    enabled: Boolean((params.enabled ?? true) && cleanPhone),
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<GetflyAccountListResponse> => {
      const searchParams = new URLSearchParams({
        phone: cleanPhone,
        limit: String(safeLimit),
        page: String(safePage),
      });
      const res = await fetch(
        `/api/getfly/accounts/search?${searchParams.toString()}`,
        { headers: getWidgetAuthHeaders() }
      );
      const json = await parseJsonSafe<{
        ok?: boolean;
        data?: GetflyAccountListResponse;
        error?: string;
      }>(res);

      if (!res.ok || !json?.ok || !json.data) {
        throw new ApiClientError(
          json?.error ?? `Lỗi tìm kiếm khách hàng (HTTP ${res.status}).`,
          res.status
        );
      }

      return {
        records: Array.isArray(json.data.records) ? json.data.records : [],
        pagination: json.data.pagination ?? {
          page: safePage,
          total_record: json.data.records?.length ?? 0,
          total_page: (json.data.records?.length ?? 0) > 0 ? 1 : 0,
        },
      };
    },
  });
}

/**
 * Fetches paginated Getfly campaigns (limit clamped below 10) for the picker modal.
 */
export function useGetflyCampaignsQuery(params: {
  q: string;
  page: number;
  limit?: number;
  enabled?: boolean;
}) {
  const cleanQ = params.q.trim();
  const safeLimit = Math.min(
    Math.max(Math.trunc(params.limit ?? SEARCH_PAGE_LIMIT) || SEARCH_PAGE_LIMIT, 1),
    9
  );
  const safePage = Math.max(Math.trunc(params.page) || 1, 1);

  return useQuery({
    queryKey: queryKeys.campaigns.list(cleanQ, safePage, safeLimit),
    enabled: params.enabled ?? true,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<GetflyCampaignListResponse> => {
      const searchParams = new URLSearchParams({
        limit: String(safeLimit),
        page: String(safePage),
      });
      if (cleanQ) {
        searchParams.set('q', cleanQ);
      }

      const res = await fetch(
        `/api/getfly/campaigns?${searchParams.toString()}`,
        { headers: getWidgetAuthHeaders() }
      );
      const json = await parseJsonSafe<{
        ok?: boolean;
        data?: GetflyCampaignListResponse;
        error?: string;
      }>(res);

      if (!res.ok || !json?.ok || !json.data) {
        throw new ApiClientError(
          json?.error ?? `Không tải được danh sách chiến dịch (HTTP ${res.status}).`,
          res.status
        );
      }

      return {
        records: Array.isArray(json.data.records) ? json.data.records : [],
        pagination: json.data.pagination ?? {
          page: safePage,
          total_record: json.data.records?.length ?? 0,
          total_page: (json.data.records?.length ?? 0) > 0 ? 1 : 0,
        },
      };
    },
  });
}

/**
 * Fetches paginated Getfly staff users (limit clamped below 10).
 */
export function useGetflyUsersQuery(params: {
  q: string;
  page: number;
  limit?: number;
  enabled?: boolean;
}) {
  const cleanQ = params.q.trim();
  const safeLimit = Math.min(
    Math.max(Math.trunc(params.limit ?? SEARCH_PAGE_LIMIT) || SEARCH_PAGE_LIMIT, 1),
    9
  );
  const safePage = Math.max(Math.trunc(params.page) || 1, 1);

  return useQuery({
    queryKey: queryKeys.users.list(cleanQ, safePage, safeLimit),
    enabled: params.enabled ?? true,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<GetflyUserListResponse> => {
      const searchParams = new URLSearchParams({
        limit: String(safeLimit),
        page: String(safePage),
      });
      if (cleanQ) {
        searchParams.set('q', cleanQ);
      }

      const res = await fetch(`/api/getfly/users?${searchParams.toString()}`, {
        headers: getWidgetAuthHeaders(),
      });
      const json = await parseJsonSafe<{
        ok?: boolean;
        data?: GetflyUserListResponse;
        error?: string;
      }>(res);

      if (!res.ok || !json?.ok || !json.data) {
        throw new ApiClientError(
          json?.error ?? `Không tải được danh sách nhân viên (HTTP ${res.status}).`,
          res.status
        );
      }

      return {
        records: Array.isArray(json.data.records) ? json.data.records : [],
        pagination: json.data.pagination ?? {
          page: safePage,
          total_record: json.data.records?.length ?? 0,
          total_page: (json.data.records?.length ?? 0) > 0 ? 1 : 0,
        },
      };
    },
  });
}

/**
 * Changes the assigned manager of an existing Getfly customer and invalidates
 * cached account queries so search cards reflect the latest manager.
 */
export function useChangeAccountManagerMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (variables: {
      accountId: string;
      accountManagerId: number;
    }): Promise<{
      endpoint: string;
      rawResponse: unknown;
    }> => {
      const endpoint = `/api/getfly/accounts/${encodeURIComponent(variables.accountId)}/manager`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: getWidgetAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          account_manager: variables.accountManagerId,
        }),
      });
      const json = await parseJsonSafe<{
        ok?: boolean;
        data?: unknown;
        error?: string;
      }>(res);

      if (!res.ok || !json?.ok) {
        throw new ApiClientError(
          json?.error ?? 'Đổi người phụ trách thất bại.',
          res.status
        );
      }

      return {
        endpoint,
        rawResponse: json,
      };
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
}

export interface FetchAccountDetailVariables {
  accountId: string;
  customFieldNames: string[];
}

/**
 * Loads full Getfly account details on demand when staff chooses to edit a match.
 */
export function useFetchAccountDetailMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      accountId,
      customFieldNames,
    }: FetchAccountDetailVariables): Promise<{
      endpoint: string;
      detail: GetflyAccountDetail;
      rawResponse: unknown;
    }> => {
      const fieldList = customFieldNames.filter(Boolean).join(',');
      const query = fieldList
        ? `?custom_field_list=${encodeURIComponent(fieldList)}`
        : '';
      const endpoint = `/api/getfly/accounts/${encodeURIComponent(accountId)}${query}`;

      const res = await fetch(endpoint, {
        headers: getWidgetAuthHeaders(),
      });
      const json = await parseJsonSafe<{
        ok?: boolean;
        data?: GetflyAccountDetail;
        error?: string;
      }>(res);

      if (!res.ok || !json?.ok || !json.data) {
        throw new ApiClientError(
          json?.error ?? 'Không tải được chi tiết khách hàng.',
          res.status
        );
      }

      queryClient.setQueryData(
        queryKeys.accounts.detail(accountId, fieldList),
        json.data
      );

      return {
        endpoint,
        detail: json.data,
        rawResponse: json,
      };
    },
  });
}

export type SaveAccountVariables =
  | {
      mode: 'create';
      payload: GetflyCreatePayload;
    }
  | {
      mode: 'update';
      accountId: string;
      payload: GetflyUpdatePayload;
    };

/**
 * Creates or updates a Getfly account and invalidates cached search queries.
 */
export function useSaveAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      variables: SaveAccountVariables
    ): Promise<{
      method: 'POST' | 'PUT';
      endpoint: string;
      rawResponse: unknown;
    }> => {
      const isUpdate = variables.mode === 'update';
      const method = isUpdate ? 'PUT' : 'POST';
      const endpoint = isUpdate
        ? `/api/getfly/accounts/${encodeURIComponent(variables.accountId)}`
        : '/api/getfly/accounts';

      const res = await fetch(endpoint, {
        method,
        headers: getWidgetAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(variables.payload),
      });
      const json = await parseJsonSafe<{
        ok?: boolean;
        data?: unknown;
        error?: string;
      }>(res);

      if (!res.ok || !json?.ok) {
        throw new ApiClientError(
          json?.error ?? 'Gửi dữ liệu sang Getfly thất bại.',
          res.status
        );
      }

      return {
        method,
        endpoint,
        rawResponse: json,
      };
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
}

/**
 * Calls server-side Retion OAuth completion proxy without exposing secrets.
 */
export function useRetionOAuthMutation() {
  return useMutation({
    mutationFn: async (variables: {
      access_token: string;
      passcode?: string;
    }) => {
      const res = await fetch('/api/retion/oauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(variables),
      });
      const json = await parseJsonSafe<{
        ok?: boolean;
        data?: unknown;
        error?: string;
      }>(res);

      if (!res.ok || !json?.ok) {
        throw new ApiClientError(
          json?.error ?? 'Xác thực OAuth với Retion thất bại.',
          res.status
        );
      }
      return json;
    },
  });
}
