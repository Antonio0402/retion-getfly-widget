'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MOCK_CONVERSATIONS } from '@/lib/mock-data';
import type {
  DebugEventEntry,
  RetionChatboxEvent,
  RetionCustomerInfo,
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
  debugEvents: DebugEventEntry[];
  pushDebugEvent: (
    kind: DebugEventEntry['kind'],
    summary: string,
    payload: unknown
  ) => void;
  mockModeEnabled: boolean;
}

function createEventId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Manages Retion iframe lifecycle: reads initial URL query params, listens for
 * Frame.postMessage events from chat.retion.ai, resolves access_token via server,
 * and exposes Mock Mode presets for local development.
 */
export function useRetionContext(): UseRetionContextResult {
  const searchParams = useSearchParams();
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
  const [debugEvents, setDebugEvents] = useState<DebugEventEntry[]>([]);
  const lastResolvedTokenRef = useRef<string>('');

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

  const resolveToken = useCallback(
    async (accessToken: string, originLabel: string) => {
      const cleanToken = accessToken.trim();
      if (!cleanToken || cleanToken === lastResolvedTokenRef.current) {
        return;
      }
      lastResolvedTokenRef.current = cleanToken;
      setResolvingToken(true);
      setTokenWarning(null);
      setSourceMode('live');

      try {
        const res = await fetch('/api/retion/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ access_token: cleanToken }),
        });
        const json = (await res.json()) as ResolveApiResponse;

        pushDebugEvent('token_resolve', `Giải mã token (${originLabel})`, json);

        if (json.ok && json.data) {
          if (json.data.customerInfo) {
            setCustomerInfo(json.data.customerInfo);
          }
          if (json.data.warning) {
            setTokenWarning(json.data.warning);
          }
        } else {
          setTokenWarning(json.error ?? 'Không thể giải mã token Retion.');
        }
      } catch {
        setTokenWarning('Lỗi mạng khi gọi /api/retion/resolve.');
      } finally {
        setResolvingToken(false);
      }
    },
    [pushDebugEvent]
  );

  useEffect(() => {
    const paramObject: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      paramObject[key] = value;
    });

    if (Object.keys(paramObject).length > 0) {
      pushDebugEvent('query_param', 'URL Query Params từ Retion', paramObject);
    }

    const queryToken =
      searchParams.get('access_token') ??
      searchParams.get('token') ??
      searchParams.get('chatbox_widget_access_token') ??
      '';

    if (queryToken.trim()) {
      void resolveToken(queryToken, 'URL query');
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
      const data = event.data as unknown;
      if (!data || typeof data !== 'object') {
        return;
      }

      const record = data as Record<string, unknown>;
      // Ignore browser extension / React DevTools noise.
      if (
        typeof record.source === 'string' &&
        record.source.startsWith('react-devtools')
      ) {
        return;
      }
      if (record.type === 'webpackOk' || record.type === 'webpackWarnings') {
        return;
      }

      pushDebugEvent(
        'post_message',
        `postMessage từ ${event.origin || 'unknown'}`,
        data
      );

      const chatboxEvent = data as RetionChatboxEvent;
      const nestedToken = chatboxEvent.payload?.access_token;
      const directToken =
        typeof record.access_token === 'string' ? record.access_token : '';
      const token =
        typeof nestedToken === 'string' && nestedToken.trim()
          ? nestedToken
          : directToken;

      if (token.trim()) {
        void resolveToken(token, 'postMessage');
        return;
      }

      if (
        'public_profile' in record &&
        record.public_profile &&
        typeof record.public_profile === 'object'
      ) {
        setSourceMode('live');
        setTokenWarning(null);
        setCustomerInfo(record as unknown as RetionCustomerInfo);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [pushDebugEvent, resolveToken]);

  const selectMockConversation = useCallback((mockId: string) => {
    const preset = MOCK_CONVERSATIONS.find((item) => item.id === mockId);
    if (!preset) {
      return;
    }
    lastResolvedTokenRef.current = '';
    setSelectedMockId(preset.id);
    setSourceMode('mock');
    setTokenWarning(null);
    setCustomerInfo(preset.info);
  }, []);

  const clearContext = useCallback(() => {
    lastResolvedTokenRef.current = '';
    setSelectedMockId('');
    setSourceMode('manual');
    setTokenWarning(null);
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
    debugEvents,
    pushDebugEvent,
    mockModeEnabled,
  };
}
