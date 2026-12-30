import type { RetionCustomerInfo } from '@/types/retion';

export const DEFAULT_RETION_APP_API_BASE =
  'https://chatbox-app.botbanhang.vn/v1';
export const DEFAULT_RETION_APP_V2_API_BASE =
  'https://chatbox-app-v2.botbanhang.vn';

export interface ResolveRetionTokenInput {
  partnerToken?: string;
  accessToken?: string;
  clientId?: string;
  messageId?: string;
  commentId?: string;
}

export interface ResolveRetionTokenResult {
  customerInfo: RetionCustomerInfo | null;
  decodedRaw: unknown;
  source:
    | 'v2_client_info'
    | 'v1_partner_auth'
    | 'decode_endpoint'
    | 'jwt_payload'
    | 'unparsed';
  warning?: string;
}

export interface RetionOAuthResult {
  ok: boolean;
  status: number;
  data: unknown;
  error?: string;
}

function getRetionAppBase(): string {
  return (
    process.env.RETION_APP_API_BASE?.trim() || DEFAULT_RETION_APP_API_BASE
  ).replace(/\/+$/, '');
}

function getRetionAppV2Base(): string {
  return (
    process.env.RETION_APP_V2_API_BASE?.trim() || DEFAULT_RETION_APP_V2_API_BASE
  ).replace(/\/+$/, '');
}

function decodeBase64UrlJson(segment: string): unknown {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padding);
  const jsonText = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(jsonText);
}

function isCustomerInfoShape(value: unknown): value is RetionCustomerInfo {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as Record<string, unknown>;
  return Boolean(
    (record.public_profile && typeof record.public_profile === 'object') ||
      (record.conversation_contact &&
        typeof record.conversation_contact === 'object')
  );
}

function mapDecodedPayloadToCustomerInfo(
  decoded: unknown
): RetionCustomerInfo | null {
  if (!decoded || typeof decoded !== 'object') {
    return null;
  }

  const record = decoded as Record<string, unknown>;

  // Direct CustomerInfo shape returned by Retion widget APIs.
  if (isCustomerInfoShape(record)) {
    return record;
  }

  // Wrapped { code: 200, data: CustomerInfo } shape.
  if ('data' in record && isCustomerInfoShape(record.data)) {
    return record.data;
  }

  // Flat JWT claims fallback if Retion encodes flat fields directly.
  const clientName =
    typeof record.client_name === 'string'
      ? record.client_name
      : typeof record.name === 'string'
        ? record.name
        : undefined;
  const clientPhone =
    typeof record.client_phone === 'string'
      ? record.client_phone
      : typeof record.phone === 'string'
        ? record.phone
        : undefined;
  const clientEmail =
    typeof record.client_email === 'string'
      ? record.client_email
      : typeof record.email === 'string'
        ? record.email
        : undefined;

  if (
    clientName ||
    clientPhone ||
    clientEmail ||
    typeof record.client_id === 'string' ||
    typeof record.fb_client_id === 'string' ||
    typeof record.page_id === 'string'
  ) {
    return {
      public_profile: {
        fb_page_id:
          typeof record.fb_page_id === 'string' ? record.fb_page_id : undefined,
        fb_client_id:
          typeof record.fb_client_id === 'string'
            ? record.fb_client_id
            : typeof record.client_id === 'string'
              ? record.client_id
              : undefined,
        page_id:
          typeof record.page_id === 'string' ? record.page_id : undefined,
        page_name:
          typeof record.page_name === 'string' ? record.page_name : undefined,
        client_name: clientName,
        conversation_id:
          typeof record.conversation_id === 'string'
            ? record.conversation_id
            : undefined,
        last_ad_id:
          typeof record.last_ad_id === 'string' ? record.last_ad_id : undefined,
      },
      conversation_contact: {
        client_phone: clientPhone,
        client_email: clientEmail,
      },
      conversation_message: {
        platform_type:
          typeof record.platform_type === 'string'
            ? record.platform_type
            : undefined,
        last_message:
          typeof record.last_message === 'string'
            ? record.last_message
            : undefined,
      },
    };
  }

  return null;
}

function extractErrorMessage(raw: unknown, status: number): string {
  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim();
    }
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error.trim();
    }
  }
  return `Retion API trả về HTTP ${status}.`;
}

/**
 * Completes widget installation OAuth on Retion, matching SDK v1.0.13
 * `WIDGET.oAuth()` without exposing secrets to the browser.
 */
export async function completeRetionOAuth(params: {
  accessToken: string;
  tokenPartner?: string;
}): Promise<RetionOAuthResult> {
  const cleanToken = params.accessToken.trim();
  if (!cleanToken) {
    return {
      ok: false,
      status: 400,
      data: null,
      error: 'Thiếu access_token từ Retion.',
    };
  }

  const endpoint = `${getRetionAppBase()}/app/app-installed/update`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        access_token: cleanToken,
        token_partner: params.tokenPartner?.trim() || 'active',
        _type: 'oauth-access-token',
      }),
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });

    const raw = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: raw,
        error: extractErrorMessage(raw, response.status),
      };
    }

    return {
      ok: true,
      status: response.status,
      data: raw,
    };
  } catch (error) {
    return {
      ok: false,
      status: 502,
      data: null,
      error:
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError')
          ? 'Hết thời gian chờ phản hồi OAuth từ Retion.'
          : 'Không thể kết nối tới máy chủ OAuth của Retion.',
    };
  }
}

/**
 * Resolves Retion widget context into CustomerInfo + raw decoded payload.
 * Order:
 * 1. v2 `partner/widget/client_info` (partner_token + RETION_SECRET_KEY)
 * 2. Custom `RETION_DECODE_ENDPOINT` override if configured
 * 3. Legacy v1 `service/partner-authenticate` (access_token + RETION_SECRET_KEY)
 * 4. Safe JWT/base64url payload inspection fallback
 */
export async function resolveRetionToken(
  input: string | ResolveRetionTokenInput
): Promise<ResolveRetionTokenResult> {
  const normalized: ResolveRetionTokenInput =
    typeof input === 'string' ? { accessToken: input } : input;

  const partnerToken = normalized.partnerToken?.trim() ?? '';
  const accessToken = normalized.accessToken?.trim() ?? '';
  const clientId = normalized.clientId?.trim() ?? '';
  const messageId = normalized.messageId?.trim() ?? '';
  const commentId = normalized.commentId?.trim() ?? '';

  if (!partnerToken && !accessToken) {
    return {
      customerInfo: null,
      decodedRaw: null,
      source: 'unparsed',
      warning: 'Không có partner_token hoặc access_token từ Retion.',
    };
  }

  const decodeEndpoint = process.env.RETION_DECODE_ENDPOINT?.trim() ?? '';
  const secretKey = process.env.RETION_SECRET_KEY?.trim() ?? '';

  // 1. Retion SDK v1.0.13 v2 endpoint (keeps RETION_SECRET_KEY server-side).
  if (partnerToken && secretKey) {
    const endpoint = `${getRetionAppV2Base()}/partner/widget/client_info`;
    const body: Record<string, string> = {
      access_token: partnerToken,
      secret_key: secretKey,
    };
    if (clientId) body.client_id = clientId;
    if (messageId) body.message_id = messageId;
    if (commentId) body.comment_id = commentId;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });

      const raw = (await response.json().catch(() => null)) as unknown;
      if (response.ok && raw) {
        const customerInfo = mapDecodedPayloadToCustomerInfo(raw);
        return {
          customerInfo,
          decodedRaw: raw,
          source: 'v2_client_info',
          ...(customerInfo
            ? {}
            : {
                warning:
                  'Đã nhận phản hồi từ Retion v2 client_info nhưng cấu trúc khác chuẩn CustomerInfo. Xem Debug Inspector để đối chiếu.',
              }),
        };
      }

      return {
        customerInfo: null,
        decodedRaw: raw,
        source: 'v2_client_info',
        warning: extractErrorMessage(raw, response.status),
      };
    } catch (error) {
      return {
        customerInfo: null,
        decodedRaw: {
          error: error instanceof Error ? error.message : String(error),
        },
        source: 'v2_client_info',
        warning: 'Không gọi được Retion v2 client_info.',
      };
    }
  }

  // 2. Optional custom decode endpoint override.
  if (decodeEndpoint) {
    const body: Record<string, string> = {
      access_token: partnerToken || accessToken,
    };
    if (clientId) body.client_id = clientId;
    if (secretKey) body.chatbox_secret_key = secretKey;

    try {
      const response = await fetch(decodeEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(secretKey ? { 'x-secret-key': secretKey } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });

      const raw = (await response.json().catch(() => null)) as unknown;
      if (response.ok && raw) {
        const customerInfo = mapDecodedPayloadToCustomerInfo(raw);
        return {
          customerInfo,
          decodedRaw: raw,
          source: 'decode_endpoint',
          ...(customerInfo
            ? {}
            : {
                warning:
                  'Đã nhận phản hồi từ RETION_DECODE_ENDPOINT nhưng cấu trúc khác chuẩn CustomerInfo. Xem Debug Inspector để đối chiếu.',
              }),
        };
      }

      return {
        customerInfo: null,
        decodedRaw: raw,
        source: 'decode_endpoint',
        warning: `RETION_DECODE_ENDPOINT trả về HTTP ${response.status}.`,
      };
    } catch (error) {
      return {
        customerInfo: null,
        decodedRaw: {
          error: error instanceof Error ? error.message : String(error),
        },
        source: 'decode_endpoint',
        warning: 'Không gọi được RETION_DECODE_ENDPOINT.',
      };
    }
  }

  // 3. Legacy Retion v1 fallback when only access_token is provided.
  if (accessToken && secretKey) {
    const endpoint = `${getRetionAppBase()}/service/partner-authenticate`;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access_token: accessToken,
          secret_key: secretKey,
        }),
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });

      const raw = (await response.json().catch(() => null)) as unknown;
      if (response.ok && raw) {
        const customerInfo = mapDecodedPayloadToCustomerInfo(raw);
        return {
          customerInfo,
          decodedRaw: raw,
          source: 'v1_partner_auth',
          ...(customerInfo
            ? {}
            : {
                warning:
                  'Đã nhận phản hồi từ Retion v1 partner-authenticate nhưng cấu trúc khác chuẩn CustomerInfo.',
              }),
        };
      }

      return {
        customerInfo: null,
        decodedRaw: raw,
        source: 'v1_partner_auth',
        warning: extractErrorMessage(raw, response.status),
      };
    } catch (error) {
      return {
        customerInfo: null,
        decodedRaw: {
          error: error instanceof Error ? error.message : String(error),
        },
        source: 'v1_partner_auth',
        warning: 'Không gọi được Retion v1 partner-authenticate.',
      };
    }
  }

  // 4. Safe JWT / base64url inspection fallback ONLY outside production.
  if (process.env.NODE_ENV === 'production') {
    return {
      customerInfo: null,
      decodedRaw: null,
      source: 'unparsed',
      warning:
        'Chưa cấu hình RETION_SECRET_KEY hợp lệ để xác thực với Retion.',
    };
  }

  const inspectToken = partnerToken || accessToken;
  const segments = inspectToken.split('.');
  const candidateSegments =
    segments.length === 3 ? [segments[1]] : [segments[0]];

  for (const seg of candidateSegments) {
    try {
      const decoded = decodeBase64UrlJson(seg);
      const customerInfo = mapDecodedPayloadToCustomerInfo(decoded);
      return {
        customerInfo,
        decodedRaw: decoded,
        source: 'jwt_payload',
        ...(customerInfo
          ? {}
          : {
              warning:
                'Token giải mã được JSON nhưng chưa chứa trường khách hàng trực tiếp. Hãy cấu hình RETION_SECRET_KEY để gọi Retion v2 client_info.',
            }),
      };
    } catch {
      // Continue to unparsed fallback if token is opaque/encrypted.
    }
  }

  return {
    customerInfo: null,
    decodedRaw: {
      tokenPreview: `${inspectToken.slice(0, 16)}... (length ${inspectToken.length})`,
    },
    source: 'unparsed',
    warning:
      'Token dạng mã hóa/opaque và chưa cấu hình RETION_SECRET_KEY. Hãy thêm biến môi trường trên máy chủ để giải mã qua Retion v2 client_info.',
  };
}
