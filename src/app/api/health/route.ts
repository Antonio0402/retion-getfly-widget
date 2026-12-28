import { NextRequest, NextResponse } from 'next/server';
import { getGetflyConfig } from '@/lib/getfly-client';

export async function GET(): Promise<NextResponse> {
  let getflyConfigured = false;
  let getflyBaseUrl: string | null = null;

  try {
    const config = getGetflyConfig();
    getflyConfigured = true;
    getflyBaseUrl = config.baseUrl;
  } catch {
    getflyConfigured = false;
  }

  return NextResponse.json({
    ok: true,
    getflyConfigured,
    getflyBaseUrl,
    retionSecretConfigured: Boolean(process.env.RETION_SECRET_KEY?.trim()),
    retionDecodeEndpointConfigured: Boolean(
      process.env.RETION_DECODE_ENDPOINT?.trim()
    ),
    requiresPasscode: Boolean(process.env.WIDGET_ADMIN_PASSCODE?.trim()),
    mockModeEnabled: process.env.NEXT_PUBLIC_ENABLE_MOCK_MODE === 'true',
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const configuredPasscode = process.env.WIDGET_ADMIN_PASSCODE?.trim() ?? '';
  if (!configuredPasscode) {
    return NextResponse.json({ ok: true, verified: true });
  }

  const body = (await request.json().catch(() => ({}))) as {
    passcode?: unknown;
  };
  const provided =
    typeof body.passcode === 'string' ? body.passcode.trim() : '';

  if (provided !== configuredPasscode) {
    return NextResponse.json(
      { ok: false, error: 'Mã xác thực quản trị không chính xác.' },
      { status: 401 }
    );
  }

  return NextResponse.json({ ok: true, verified: true });
}
