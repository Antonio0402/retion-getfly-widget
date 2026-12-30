import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mintWidgetSessionToken,
  requireWidgetSession,
  verifyWidgetSessionToken,
} from '@/lib/widget-auth';

describe('widget-auth', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-30T01:00:00Z'));
    process.env = {
      ...originalEnv,
      RETION_SECRET_KEY: 'retion-secret-for-test',
      WIDGET_SESSION_SECRET: '',
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env = originalEnv;
  });

  it('mints and verifies a signed session token for verified Retion sources', () => {
    const token = mintWidgetSessionToken({
      orgId: 'org-jw',
      pageId: 'page-123',
      userId: 'staff-1',
      source: 'v2_client_info',
      ttlSeconds: 3600,
    });

    expect(token).toBeTruthy();
    const payload = verifyWidgetSessionToken(token!);
    expect(payload).toMatchObject({
      org_id: 'org-jw',
      page_id: 'page-123',
      user_id: 'staff-1',
      src: 'v2_client_info',
    });
  });

  it('rejects tampered, expired, or unsigned tokens', () => {
    const token = mintWidgetSessionToken({
      orgId: 'org-jw',
      source: 'v2_client_info',
      ttlSeconds: 120,
    })!;

    const [segment, sig] = token.split('.');
    expect(verifyWidgetSessionToken(`${segment}.tampered-${sig}`)).toBeNull();

    vi.advanceTimersByTime(121 * 1000);
    expect(verifyWidgetSessionToken(token)).toBeNull();

    expect(verifyWidgetSessionToken('invalid.token')).toBeNull();
  });

  it('returns null when no signing secret is configured', () => {
    process.env.RETION_SECRET_KEY = '';
    process.env.WIDGET_SESSION_SECRET = '';

    expect(
      mintWidgetSessionToken({ orgId: 'org-jw', source: 'v2_client_info' })
    ).toBeNull();
  });

  it('requireWidgetSession returns 401 without bearer token and payload when valid', () => {
    const unauthReq = new Request(
      'https://widget.jwhospital.vn/api/getfly/metadata'
    );
    const unauthRes = requireWidgetSession(unauthReq);
    expect(unauthRes).toBeInstanceOf(Response);
    if (unauthRes instanceof Response) {
      expect(unauthRes.status).toBe(401);
      expect(unauthRes.headers.get('Cache-Control')).toBe('no-store');
    }

    const validToken = mintWidgetSessionToken({
      orgId: 'org-jw',
      pageId: 'page-1',
      source: 'v2_client_info',
    })!;
    const validReq = new Request(
      'https://widget.jwhospital.vn/api/getfly/metadata',
      { headers: { Authorization: `Bearer ${validToken}` } }
    );
    const session = requireWidgetSession(validReq);
    expect(session).not.toBeInstanceOf(Response);
    if (!(session instanceof Response)) {
      expect(session.org_id).toBe('org-jw');
      expect(session.page_id).toBe('page-1');
    }
  });
});
