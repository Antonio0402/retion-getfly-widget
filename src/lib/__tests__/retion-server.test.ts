import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  completeRetionOAuth,
  resolveRetionToken,
} from '@/lib/retion-server';

describe('retion-server', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      RETION_SECRET_KEY: '',
      RETION_DECODE_ENDPOINT: '',
      RETION_APP_API_BASE: '',
      RETION_APP_V2_API_BASE: '',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('calls Retion app-installed/update with SDK v1.0.13 payload on OAuth', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 200, data: { installed: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await completeRetionOAuth({ accessToken: 'oauth-tok-123' });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://chatbox-app.botbanhang.vn/v1/app/app-installed/update'
    );
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      access_token: 'oauth-tok-123',
      token_partner: 'active',
      _type: 'oauth-access-token',
    });
  });

  it('returns error details when Retion OAuth returns non-2xx', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid token' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await completeRetionOAuth({ accessToken: 'bad-token' });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(401);
    expect(result.error).toBe('Invalid token');
  });

  it('uses Retion v2 client_info endpoint for partner_token with RETION_SECRET_KEY', async () => {
    process.env.RETION_SECRET_KEY = 'secret-xyz';
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 200,
          data: {
            public_profile: {
              fb_client_id: 'client-1',
              client_name: 'Nguyen Van A',
            },
            conversation_contact: {
              client_phone: '0909123456',
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await resolveRetionToken({
      partnerToken: 'partner-tok-1',
      clientId: 'client-1',
      messageId: 'msg-1',
    });

    expect(result.source).toBe('v2_client_info');
    expect(result.customerInfo?.public_profile.client_name).toBe(
      'Nguyen Van A'
    );
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://chatbox-app-v2.botbanhang.vn/partner/widget/client_info'
    );
    expect(JSON.parse(String(init.body))).toEqual({
      access_token: 'partner-tok-1',
      secret_key: 'secret-xyz',
      client_id: 'client-1',
      message_id: 'msg-1',
    });
  });

  it('falls back to legacy v1 partner-authenticate when only access_token is given', async () => {
    process.env.RETION_SECRET_KEY = 'secret-xyz';
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          public_profile: {
            client_name: 'Legacy User',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await resolveRetionToken({
      accessToken: 'legacy-tok-1',
    });

    expect(result.source).toBe('v1_partner_auth');
    expect(result.customerInfo?.public_profile.client_name).toBe('Legacy User');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://chatbox-app.botbanhang.vn/v1/service/partner-authenticate'
    );
    expect(JSON.parse(String(init.body))).toEqual({
      access_token: 'legacy-tok-1',
      secret_key: 'secret-xyz',
    });
  });

  it('falls back to decoding JWT payload when RETION_SECRET_KEY is not set', async () => {
    const payload = Buffer.from(
      JSON.stringify({ client_name: 'JWT User', client_phone: '0911222333' })
    ).toString('base64url');
    const token = `header.${payload}.sig`;

    const result = await resolveRetionToken({ partnerToken: token });

    expect(result.source).toBe('jwt_payload');
    expect(result.customerInfo?.public_profile.client_name).toBe('JWT User');
    expect(result.customerInfo?.conversation_contact?.client_phone).toBe(
      '0911222333'
    );
  });
});
