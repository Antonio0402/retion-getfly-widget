import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

export const WIDGET_SESSION_TTL_SECONDS = 2 * 60 * 60; // 2 hours

export type VerifiedRetionSource =
  | 'v2_client_info'
  | 'v1_partner_auth'
  | 'decode_endpoint';

export interface WidgetSessionPayload {
  org_id?: string;
  page_id?: string;
  user_id?: string;
  src: VerifiedRetionSource;
  iat: number;
  exp: number;
}

const VERIFIED_SOURCES = new Set<string>([
  'v2_client_info',
  'v1_partner_auth',
  'decode_endpoint',
]);

function getSigningSecret(): string | null {
  const raw =
    process.env.WIDGET_SESSION_SECRET?.trim() ||
    process.env.RETION_SECRET_KEY?.trim() ||
    '';
  if (!raw) {
    return null;
  }
  // Domain-separate the HMAC key from the raw Retion secret.
  return createHmac('sha256', raw)
    .update('retion-widget-session-v1')
    .digest('hex');
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function decodeBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signPayloadSegment(segment: string, secret: string): string {
  return createHmac('sha256', secret).update(segment).digest('base64url');
}

/**
 * Mints a short-lived HMAC-SHA256 bearer token after server-side Retion verification.
 * Returns null if no signing secret is configured.
 */
export function mintWidgetSessionToken(input: {
  orgId?: string;
  pageId?: string;
  userId?: string;
  source: VerifiedRetionSource;
  ttlSeconds?: number;
}): string | null {
  const secret = getSigningSecret();
  if (!secret || !VERIFIED_SOURCES.has(input.source)) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  const ttl = Math.max(Math.trunc(input.ttlSeconds ?? WIDGET_SESSION_TTL_SECONDS), 60);
  const payload: WidgetSessionPayload = {
    src: input.source,
    iat: now,
    exp: now + ttl,
  };

  if (input.orgId?.trim()) payload.org_id = input.orgId.trim();
  if (input.pageId?.trim()) payload.page_id = input.pageId.trim();
  if (input.userId?.trim()) payload.user_id = input.userId.trim();

  const segment = encodeBase64Url(JSON.stringify(payload));
  const signature = signPayloadSegment(segment, secret);
  return `${segment}.${signature}`;
}

/**
 * Verifies signature, source, and expiry of a widget session token using
 * constant-time comparison.
 */
export function verifyWidgetSessionToken(
  token: string
): WidgetSessionPayload | null {
  const secret = getSigningSecret();
  if (!secret) {
    return null;
  }

  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }

  const [segment, providedSig] = parts;
  const expectedSig = signPayloadSegment(segment, secret);

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(decodeBase64Url(segment)) as Partial<WidgetSessionPayload>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.src !== 'string' ||
      !VERIFIED_SOURCES.has(parsed.src)
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) {
      return null;
    }

    return parsed as WidgetSessionPayload;
  } catch {
    return null;
  }
}

function extractBearerToken(request: Request): string {
  const authHeader = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1].trim() : '';
}

export interface DevBypassSession {
  src: 'dev_bypass';
  iat: number;
  exp: number;
}

/**
 * Guards `/api/getfly/*` handlers. In `development` (`next dev`), missing or
 * unverified sessions bypass auth so localhost testing works without a Retion
 * iframe token. Production and test environments fail closed with 401.
 */
export function requireWidgetSession(
  request: Request
): WidgetSessionPayload | DevBypassSession | NextResponse {
  const token = extractBearerToken(request);
  const session = token ? verifyWidgetSessionToken(token) : null;

  if (session) {
    return session;
  }

  if (process.env.NODE_ENV === 'development') {
    const now = Math.floor(Date.now() / 1000);
    return {
      src: 'dev_bypass',
      iat: now,
      exp: now + WIDGET_SESSION_TTL_SECONDS,
    };
  }

  return NextResponse.json(
    {
      ok: false,
      code: 'UNAUTHORIZED',
      error:
        'Phiên làm việc không hợp lệ hoặc đã hết hạn. Vui lòng mở widget từ Retion Chat.',
    },
    { status: 401, headers: { 'Cache-Control': 'no-store' } }
  );
}
