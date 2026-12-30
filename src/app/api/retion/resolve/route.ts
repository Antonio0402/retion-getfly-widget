import { NextRequest, NextResponse } from 'next/server';
import { resolveRetionToken } from '@/lib/retion-server';
import { retionResolveSchema } from '@/lib/validation';
import {
  mintWidgetSessionToken,
  type VerifiedRetionSource,
} from '@/lib/widget-auth';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

function isVerifiedSource(source: string): source is VerifiedRetionSource {
  return (
    source === 'v2_client_info' ||
    source === 'v1_partner_auth' ||
    source === 'decode_endpoint'
  );
}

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
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await resolveRetionToken({
      partnerToken: parsed.data.partner_token,
      accessToken: parsed.data.access_token,
      clientId: parsed.data.client_id,
      messageId: parsed.data.message_id,
      commentId: parsed.data.comment_id,
    });

    const isProd = process.env.NODE_ENV === 'production';

    if (!result.customerInfo || !isVerifiedSource(result.source)) {
      if (isProd) {
        return NextResponse.json(
          {
            ok: false,
            code: 'UNAUTHORIZED',
            error:
              result.warning ??
              'Không thể xác thực phiên làm việc với Retion.',
          },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        { ok: true, data: result },
        { headers: NO_STORE_HEADERS }
      );
    }

    const orgId = result.customerInfo.public_profile?.org_id;
    const pageId =
      result.customerInfo.public_profile?.page_id ??
      result.customerInfo.public_profile?.fb_page_id;
    const userId =
      result.customerInfo.public_profile?.current_user_id ??
      result.customerInfo.public_profile?.current_staff_id;

    const sessionToken = mintWidgetSessionToken({
      orgId,
      pageId,
      userId,
      source: result.source,
    });

    if (!sessionToken) {
      return NextResponse.json(
        {
          ok: false,
          code: 'SESSION_CONFIG_ERROR',
          error:
            'Máy chủ chưa cấu hình RETION_SECRET_KEY / WIDGET_SESSION_SECRET để ký phiên làm việc.',
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        data: {
          customerInfo: result.customerInfo,
          decodedRaw: isProd ? null : result.decodedRaw,
          source: result.source,
          ...(result.warning ? { warning: result.warning } : {}),
          sessionToken,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể giải mã token từ Retion.';
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
