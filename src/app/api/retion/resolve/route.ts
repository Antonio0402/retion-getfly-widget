import { NextRequest, NextResponse } from 'next/server';
import { resolveRetionToken } from '@/lib/retion-server';
import { retionResolveSchema } from '@/lib/validation';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const rawBody = (await request.json().catch(() => null)) as unknown;
    const parsed = retionResolveSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Thiếu partner_token hoặc access_token để giải mã.',
        },
        { status: 400 }
      );
    }

    const result = await resolveRetionToken({
      partnerToken: parsed.data.partner_token,
      accessToken: parsed.data.access_token,
      clientId: parsed.data.client_id,
      messageId: parsed.data.message_id,
      commentId: parsed.data.comment_id,
    });

    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể giải mã token từ Retion.';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
