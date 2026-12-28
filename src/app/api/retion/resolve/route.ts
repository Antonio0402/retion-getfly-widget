import { NextRequest, NextResponse } from 'next/server';
import { resolveRetionToken } from '@/lib/retion-server';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      access_token?: unknown;
    };
    const accessToken =
      typeof body.access_token === 'string' ? body.access_token : '';

    if (!accessToken.trim()) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu access_token để giải mã.' },
        { status: 400 }
      );
    }

    const result = await resolveRetionToken(accessToken);
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể giải mã access_token từ Retion.';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
