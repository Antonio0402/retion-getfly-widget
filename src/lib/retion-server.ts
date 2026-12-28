import type { RetionCustomerInfo } from '@/types/retion';

export interface ResolveRetionTokenResult {
  customerInfo: RetionCustomerInfo | null;
  decodedRaw: unknown;
  source: 'decode_endpoint' | 'jwt_payload' | 'unparsed';
  warning?: string;
}

function decodeBase64UrlJson(segment: string): unknown {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padding);
  const jsonText = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(jsonText);
}

function mapDecodedPayloadToCustomerInfo(
  decoded: unknown
): RetionCustomerInfo | null {
  if (!decoded || typeof decoded !== 'object') {
    return null;
  }

  const record = decoded as Record<string, unknown>;

  // Direct CustomerInfo shape returned by bbh-chatbox-widget or decode API.
  if (
    'public_profile' in record &&
    record.public_profile &&
    typeof record.public_profile === 'object'
  ) {
    return record as unknown as RetionCustomerInfo;
  }

  // Wrapped { data: CustomerInfo } shape.
  if (
    'data' in record &&
    record.data &&
    typeof record.data === 'object' &&
    'public_profile' in (record.data as Record<string, unknown>)
  ) {
    return record.data as RetionCustomerInfo;
  }

  // Flat JWT claims fallback if Retion Chat V3 encodes flat fields directly.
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

/**
 * Resolves a Retion widget access_token into CustomerInfo + raw decoded payload
 * for the Debug Inspector. Uses RETION_DECODE_ENDPOINT + RETION_SECRET_KEY when
 * configured, otherwise inspects JWT/base64url payload safely.
 */
export async function resolveRetionToken(
  accessToken: string
): Promise<ResolveRetionTokenResult> {
  const token = accessToken.trim();
  if (!token) {
    return {
      customerInfo: null,
      decodedRaw: null,
      source: 'unparsed',
      warning: 'Không có access_token từ Retion.',
    };
  }

  const decodeEndpoint = process.env.RETION_DECODE_ENDPOINT?.trim() ?? '';
  const secretKey = process.env.RETION_SECRET_KEY?.trim() ?? '';

  if (decodeEndpoint) {
    try {
      const response = await fetch(decodeEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(secretKey ? { 'x-secret-key': secretKey } : {}),
        },
        body: JSON.stringify({
          access_token: token,
          ...(secretKey ? { chatbox_secret_key: secretKey } : {}),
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

  // Try decoding JWT middle segment or raw base64url JSON payload.
  const segments = token.split('.');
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
                'Token giải mã được JSON nhưng chưa chứa trường khách hàng trực tiếp. Cần cấu hình RETION_DECODE_ENDPOINT để lấy hồ sơ đầy đủ từ Retion.',
            }),
      };
    } catch {
      // Continue to unparsed fallback if token is opaque/encrypted.
    }
  }

  return {
    customerInfo: null,
    decodedRaw: {
      tokenPreview: `${token.slice(0, 16)}... (length ${token.length})`,
    },
    source: 'unparsed',
    warning:
      'Token dạng mã hóa/opaque và chưa cấu hình RETION_DECODE_ENDPOINT. Hãy kiểm tra Debug Inspector khi gắn lên Retion Chat V3.',
  };
}
