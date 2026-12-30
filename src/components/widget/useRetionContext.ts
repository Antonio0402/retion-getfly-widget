'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ApiClientError, queryKeys } from '@/lib/query-keys';
import { setWidgetSessionToken } from '@/lib/widget-session-client';
import type {
  DebugEventEntry,
  RetionChatboxEvent,
  RetionCustomerInfo,
  RetionResolveRequest,
} from '@/types/retion';

interface ResolveApiResponse {
  ok: boolean;
  code?: string;
  data?: {
    customerInfo: RetionCustomerInfo | null;
    decodedRaw: unknown;
    source: string;
    warning?: string;
    sessionToken?: string;
  };
  error?: string;
}

export type WidgetSessionStatus =
  | 'initializing'
  | 'verifying'
  | 'authenticated'
  | 'blocked_standalone'
  | 'unauthorized';

export interface UseRetionContextResult {
  customerInfo: RetionCustomerInfo | null;
  sourceMode: 'live' | 'manual';
  sessionStatus: WidgetSessionStatus;
  sessionError: string | null;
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
}

const RETION_RESOLVE_STALE_TIME_MS = 2 * 60 * 1000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const IS_DEVELOPMENT = process.env.NODE_ENV === 'development';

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

function isAllowedRetionOrigin(origin: string): boolean {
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
      !IS_PRODUCTION &&
      (hostname === 'localhost' || hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function isEmbeddedInIframe(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.self !== window.top;
  } catch {
    // Cross-origin frame access throws SecurityError, confirming iframe embedding.
    return true;
  }
}

/**
 * Manages Retion iframe lifecycle matching `bbh-chatbox-widget-js-sdk` v1.0.13:
 * enforces iframe embedding in production, exchanges tokens server-side for an
 * in-memory HMAC-signed bearer session token, and listens for origin-verified
 * `CHATBOX` `RELOAD` postMessage events.
 */
export function useRetionContext(): UseRetionContextResult {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [customerInfo, setCustomerInfo] = useState<RetionCustomerInfo | null>(
    null
  );
  const [sourceMode, setSourceMode] = useState<'live' | 'manual'>('manual');
  const [sessionStatus, setSessionStatus] =
    useState<WidgetSessionStatus>('initializing');
  const [sessionError, setSessionError] = useState<string | null>(null);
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
      setSessionStatus((prev) =>
        prev === 'authenticated' ? 'authenticated' : 'verifying'
      );
      setSessionError(null);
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
                parsed?.error ??
                  `Không thể xác thực phiên làm việc với Retion (HTTP ${res.status}).`,
                res.status
              );
            }
            return parsed;
          },
        });

        pushDebugEvent('token_resolve', `Giải mã (${originLabel})`, json);

        if (json.ok && json.data) {
          if (json.data.sessionToken) {
            setWidgetSessionToken(json.data.sessionToken);
            setSessionStatus('authenticated');
            setSessionError(null);
          } else if (IS_DEVELOPMENT) {
            setWidgetSessionToken(null);
            setSessionStatus('authenticated');
            setSessionError(null);
          } else {
            setWidgetSessionToken(null);
            setSessionStatus('unauthorized');
            setSessionError(
              json.data.warning ??
                'Không nhận được phiên làm việc hợp lệ từ Retion.'
            );
          }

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
          setWidgetSessionToken(null);
          const errorMessage =
            json.error ?? 'Không thể giải mã token Retion.';
          if (IS_DEVELOPMENT) {
            setSessionStatus('authenticated');
            setSessionError(null);
          } else {
            setSessionStatus('unauthorized');
            setSessionError(errorMessage);
          }
          setTokenWarning(errorMessage);
        }
      } catch (error) {
        lastResolvedKeyRef.current = '';
        setWidgetSessionToken(null);
        const message =
          error instanceof Error
            ? error.message
            : 'Lỗi mạng khi gọi /api/retion/resolve.';

        if (IS_DEVELOPMENT) {
          setSessionStatus('authenticated');
          setSessionError(null);
        } else {
          setSessionStatus('unauthorized');
          setSessionError(message);
        }
        setTokenWarning(message);
      } finally {
        setResolvingToken(false);
      }
    },
    [pushDebugEvent, queryClient]
  );

  useEffect(() => {
    if (IS_PRODUCTION && !isEmbeddedInIframe()) {
      setWidgetSessionToken(null);
      setSessionStatus('blocked_standalone');
      setSessionError('Widget chỉ khả dụng bên trong Retion Chat.');
      return;
    }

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

    if (IS_DEVELOPMENT) {
      setSessionStatus('authenticated');
      setSessionError(null);
      return;
    }

    setSessionStatus((prev) =>
      prev === 'authenticated' ? 'authenticated' : 'unauthorized'
    );
    setSessionError(
      'Chưa nhận được token phiên chat từ Retion. Hãy mở Widget từ hội thoại trên Retion Chat.'
    );
    // Run only when URL searchParams change or on initial mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (IS_PRODUCTION && !isEmbeddedInIframe()) {
      return;
    }

    const handleMessage = (event: MessageEvent) => {
      if (!isAllowedRetionOrigin(event.origin)) {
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

      // Support direct token payloads from trusted Retion origins.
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

      // Never accept unverified raw CustomerInfo in production.
      if (
        !IS_PRODUCTION &&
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
  }, [pushDebugEvent, resolveContext]);

  const clearContext = useCallback(() => {
    lastResolvedKeyRef.current = '';
    setWidgetSessionToken(null);
    setSourceMode('manual');
    setTokenWarning(null);
    setClientId(null);
    setCustomerInfo(null);
  }, []);

  return {
    customerInfo,
    sourceMode,
    sessionStatus,
    sessionError,
    clearContext,
    resolvingToken,
    tokenWarning,
    isPageAdmin,
    clientId,
    debugEvents,
    pushDebugEvent,
  };
}
