import { NextRequest, NextResponse } from 'next/server';
import { getGetflyConfig } from '@/lib/getfly-client';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(): Promise<NextResponse> {
  let getflyConfigured = false;

  try {
    getGetflyConfig();
    getflyConfigured = true;
  } catch {
    getflyConfigured = false;
  }

  return NextResponse.json(
    {
      ok: true,
      getflyConfigured,
      requiresPasscode: Boolean(process.env.WIDGET_ADMIN_PASSCODE?.trim()),
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const configuredPasscode = process.env.WIDGET_ADMIN_PASSCODE?.trim() ?? '';
  if (!configuredPasscode) {
    return NextResponse.json(
      { ok: true, verified: true },
      { headers: NO_STORE_HEADERS }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    passcode?: unknown;
  };
  const provided =
    typeof body.passcode === 'string' ? body.passcode.trim() : '';

  if (provided !== configuredPasscode) {
    return NextResponse.json(
      { ok: false, error: 'Mã xác thực quản trị không chính xác.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: true, verified: true },
    { headers: NO_STORE_HEADERS }
  );
}
