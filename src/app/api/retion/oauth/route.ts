import { NextRequest, NextResponse } from 'next/server';
import { completeRetionOAuth } from '@/lib/retion-server';
import { retionOAuthSchema } from '@/lib/validation';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const rawBody = (await request.json().catch(() => null)) as unknown;
    const parsed = retionOAuthSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Dữ liệu xác thực OAuth không hợp lệ.',
        },
        { status: 400 }
      );
    }

    const configuredPasscode = process.env.WIDGET_ADMIN_PASSCODE?.trim() ?? '';
    if (configuredPasscode) {
      const providedPasscode = parsed.data.passcode ?? '';
      if (providedPasscode !== configuredPasscode) {
        return NextResponse.json(
          { ok: false, error: 'Mã xác thực quản trị không chính xác.' },
          { status: 401 }
        );
      }
    }

    const result = await completeRetionOAuth({
      accessToken: parsed.data.access_token,
      tokenPartner: parsed.data.token_partner,
    });

    if (!result.ok) {
      const status = result.status >= 400 ? result.status : 502;
      return NextResponse.json(
        {
          ok: false,
          error: result.error ?? 'Không thể hoàn tất xác thực OAuth với Retion.',
        },
        { status }
      );
    }

    return NextResponse.json({ ok: true, data: result.data });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Có lỗi xảy ra khi xác thực OAuth với Retion.';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
