'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { MOCK_CONVERSATIONS } from '@/lib/mock-data';
import { ApiClientError, queryKeys } from '@/lib/query-keys';
import type {
  DebugEventEntry,
  RetionChatboxEvent,
  RetionCustomerInfo,
  RetionResolveRequest,
} from '@/types/retion';

interface ResolveApiResponse {
  ok: boolean;
  data?: {
    customerInfo: RetionCustomerInfo | null;
    decodedRaw: unknown;
    source: string;
    warning?: string;
  };
  error?: string;
}

export interface UseRetionContextResult {
  customerInfo: RetionCustomerInfo | null;
  sourceMode: 'live' | 'mock' | 'manual';
  selectedMockId: string;
  selectMockConversation: (mockId: string) => void;
  clearContext: () => void;
  resolvingToken: boolean;
  tokenWarning: string | null;
  isPageAdmin: boolean;
  clientId: string | null;
  debugEvents: DebugEventEntry[];
  pushDebugEvent: (
    kind: DebugEventEntry['kind'],
    summary: string,
    payload: unknown
  ) => void;
  mockModeEnabled: boolean;
}

const RETION_RESOLVE_STALE_TIME_MS = 2 * 60 * 1000;

function createEventId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Normalizes URL query values and strips literal `"undefined"` sent by Retion.
 */
function cleanQueryValue(value: string | null | undefined): string {
  const trimmed = (value ?? '').trim();
  return trimmed === 'undefined' ? '' : trimmed;
}

function parseBooleanFlag(value: string): boolean {
  try {
    return JSON.parse(value) === true;
  } catch {
    return false;
  }
}

function isAllowedRetionOrigin(origin: string, allowLocalhost: boolean): boolean {
  if (!origin) {
    return false;
  }
  if (typeof window !== 'undefined' && origin === window.location.origin) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    const hostname = parsed.hostname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      (hostname === 'retion.ai' ||
        hostname.endsWith('.retion.ai') ||
        hostname === 'botbanhang.vn' ||
        hostname.endsWith('.botbanhang.vn'))
    ) {
      return true;
    }
    if (
      allowLocalhost &&
      (hostname === 'localhost' || hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Manages Retion iframe lifecycle matching `bbh-chatbox-widget-js-sdk` v1.0.13:
 * reads v2 (`partner_token`, `client_id`, `message_id`, `comment_id`) and legacy
 * (`access_token`) query params, listens for origin-verified `CHATBOX` `RELOAD`
 * postMessage events, and caches `/api/retion/resolve` via TanStack Query so
 * switching back to a recent conversation is instant.
 */
export function useRetionContext(): UseRetionContextResult {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const mockModeEnabled = process.env.NEXT_PUBLIC_ENABLE_MOCK_MODE === 'true';

  const [customerInfo, setCustomerInfo] = useState<RetionCustomerInfo | null>(
    null
  );
  const [sourceMode, setSourceMode] = useState<'live' | 'mock' | 'manual'>(
    'manual'
  );
  const [selectedMockId, setSelectedMockId] = useState<string>('');
  const [resolvingToken, setResolvingToken] = useState(false);
  const [tokenWarning, setTokenWarning] = useState<string | null>(null);
  const [isPageAdmin, setIsPageAdmin] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [debugEvents, setDebugEvents] = useState<DebugEventEntry[]>([]);
  const lastResolvedKeyRef = useRef<string>('');

  const pushDebugEvent = useCallback(
    (kind: DebugEventEntry['kind'], summary: string, payload: unknown) => {
      setDebugEvents((prev) => [
        {
          id: createEventId(),
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          kind,
          summary,
          payload,
        },
        ...prev.slice(0, 24),
      ]);
    },
    []
  );

  const resolveContext = useCallback(
    async (requestPayload: RetionResolveRequest, originLabel: string) => {
      const partnerToken = cleanQueryValue(requestPayload.partner_token);
      const accessToken = cleanQueryValue(requestPayload.access_token);
      const nextClientId = cleanQueryValue(requestPayload.client_id);
      const messageId = cleanQueryValue(requestPayload.message_id);
      const commentId = cleanQueryValue(requestPayload.comment_id);

      if (!partnerToken && !accessToken) {
        return;
      }

      const compositeKey = `${partnerToken}|${accessToken}|${nextClientId}|${messageId}|${commentId}`;
      if (compositeKey === lastResolvedKeyRef.current) {
        return;
      }
      lastResolvedKeyRef.current = compositeKey;

      if (nextClientId) {
        setClientId(nextClientId);
      }

      setResolvingToken(true);
      setTokenWarning(null);
      setSourceMode('live');

      const body: RetionResolveRequest = {};
      if (partnerToken) body.partner_token = partnerToken;
      if (accessToken) body.access_token = accessToken;
      if (nextClientId) body.client_id = nextClientId;
      if (messageId) body.message_id = messageId;
      if (commentId) body.comment_id = commentId;

      try {
        const json = await queryClient.fetchQuery({
          queryKey: queryKeys.retion.resolve(compositeKey),
          staleTime: RETION_RESOLVE_STALE_TIME_MS,
          retry: false,
          queryFn: async (): Promise<ResolveApiResponse> => {
            const res = await fetch('/api/retion/resolve', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            });
            const parsed = (await res.json().catch(() => null)) as
              | ResolveApiResponse
              | null;
            if (!res.ok || !parsed) {
              throw new ApiClientError(
                parsed?.error ?? `Không thể giải mã token Retion (HTTP ${res.status}).`,
                res.status
              );
            }
            return parsed;
          },
        });

        pushDebugEvent('token_resolve', `Giải mã (${originLabel})`, json);

        if (json.ok && json.data) {
          if (json.data.customerInfo) {
            setCustomerInfo(json.data.customerInfo);
            const resolvedClientId =
              json.data.customerInfo.public_profile?.fb_client_id;
            if (resolvedClientId) {
              setClientId(resolvedClientId);
            }
          }
          if (json.data.warning) {
            setTokenWarning(json.data.warning);
          }
        } else {
          setTokenWarning(json.error ?? 'Không thể giải mã token Retion.');
        }
      } catch (error) {
        setTokenWarning(
          error instanceof Error
            ? error.message
            : 'Lỗi mạng khi gọi /api/retion/resolve.'
        );
      } finally {
        setResolvingToken(false);
      }
    },
    [pushDebugEvent, queryClient]
  );

  useEffect(() => {
    const paramObject: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      paramObject[key] = value;
    });

    if (Object.keys(paramObject).length > 0) {
      pushDebugEvent('query_param', 'URL Query Params từ Retion', paramObject);
    }

    const partnerToken = cleanQueryValue(searchParams.get('partner_token'));
    const accessToken = cleanQueryValue(
      searchParams.get('access_token') ??
        searchParams.get('token') ??
        searchParams.get('chatbox_widget_access_token')
    );
    const queryClientId = cleanQueryValue(searchParams.get('client_id'));
    const messageId = cleanQueryValue(searchParams.get('message_id'));
    const commentId = cleanQueryValue(searchParams.get('comment_id'));
    const adminFlag = cleanQueryValue(searchParams.get('is_page_admin'));

    if (adminFlag) {
      setIsPageAdmin(parseBooleanFlag(adminFlag));
    }
    if (queryClientId) {
      setClientId(queryClientId);
    }

    if (partnerToken || accessToken) {
      void resolveContext(
        {
          partner_token: partnerToken,
          access_token: accessToken,
          client_id: queryClientId,
          message_id: messageId,
          comment_id: commentId,
        },
        'URL query'
      );
      return;
    }

    if (mockModeEnabled && !customerInfo && sourceMode === 'manual') {
      const firstMock = MOCK_CONVERSATIONS[0];
      if (firstMock) {
        setSelectedMockId(firstMock.id);
        setSourceMode('mock');
        setCustomerInfo(firstMock.info);
      }
    }
    // Run only when URL searchParams change or on initial mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isAllowedRetionOrigin(event.origin, mockModeEnabled)) {
        return;
      }

      const data = event.data as unknown;
      if (!data || typeof data !== 'object') {
        return;
      }

      const record = data as Record<string, unknown>;
      // Ignore browser extension / React DevTools / webpack HMR noise.
      if (
        typeof record.source === 'string' &&
        record.source.startsWith('react-devtools')
      ) {
        return;
      }
      if (record.type === 'webpackOk' || record.type === 'webpackWarnings') {
        return;
      }

      const chatboxEvent = data as RetionChatboxEvent;
      if (chatboxEvent.from === 'CHATBOX') {
        pushDebugEvent(
          'post_message',
          `CHATBOX ${chatboxEvent.type ?? 'EVENT'} từ ${event.origin}`,
          data
        );

        if (chatboxEvent.type === 'RELOAD' && chatboxEvent.payload) {
          void resolveContext(
            {
              partner_token:
                typeof chatboxEvent.payload.partner_token === 'string'
                  ? chatboxEvent.payload.partner_token
                  : undefined,
              access_token:
                typeof chatboxEvent.payload.access_token === 'string'
                  ? chatboxEvent.payload.access_token
                  : undefined,
              client_id:
                typeof chatboxEvent.payload.client_id === 'string'
                  ? chatboxEvent.payload.client_id
                  : undefined,
              message_id:
                typeof chatboxEvent.payload.message_id === 'string'
                  ? chatboxEvent.payload.message_id
                  : undefined,
              comment_id:
                typeof chatboxEvent.payload.comment_id === 'string'
                  ? chatboxEvent.payload.comment_id
                  : undefined,
            },
            'postMessage RELOAD'
          );
        }
        return;
      }

      // Support direct token or CustomerInfo payloads from trusted Retion origins.
      const directPartnerToken =
        typeof record.partner_token === 'string' ? record.partner_token : '';
      const directAccessToken =
        typeof record.access_token === 'string' ? record.access_token : '';
      if (directPartnerToken.trim() || directAccessToken.trim()) {
        pushDebugEvent('post_message', `postMessage từ ${event.origin}`, data);
        void resolveContext(
          {
            partner_token: directPartnerToken,
            access_token: directAccessToken,
            client_id:
              typeof record.client_id === 'string'
                ? record.client_id
                : undefined,
          },
          'postMessage'
        );
        return;
      }

      if (
        'public_profile' in record &&
        record.public_profile &&
        typeof record.public_profile === 'object'
      ) {
        pushDebugEvent('post_message', `CustomerInfo từ ${event.origin}`, data);
        setSourceMode('live');
        setTokenWarning(null);
        setCustomerInfo(record as unknown as RetionCustomerInfo);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [mockModeEnabled, pushDebugEvent, resolveContext]);

  const selectMockConversation = useCallback((mockId: string) => {
    const preset = MOCK_CONVERSATIONS.find((item) => item.id === mockId);
    if (!preset) {
      return;
    }
    lastResolvedKeyRef.current = '';
    setSelectedMockId(preset.id);
    setSourceMode('mock');
    setTokenWarning(null);
    setCustomerInfo(preset.info);
  }, []);

  const clearContext = useCallback(() => {
    lastResolvedKeyRef.current = '';
    setSelectedMockId('');
    setSourceMode('manual');
    setTokenWarning(null);
    setClientId(null);
    setCustomerInfo(null);
  }, []);

  return {
    customerInfo,
    sourceMode,
    selectedMockId,
    selectMockConversation,
    clearContext,
    resolvingToken,
    tokenWarning,
    isPageAdmin,
    clientId,
    debugEvents,
    pushDebugEvent,
    mockModeEnabled,
  };
}
