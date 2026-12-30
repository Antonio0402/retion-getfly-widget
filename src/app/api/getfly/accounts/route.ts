import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { createAccount, createOpportunity } from '@/lib/getfly-client';
import { createAccountSchema } from '@/lib/validation';
import { requireWidgetSession } from '@/lib/widget-auth';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = requireWidgetSession(request);
  if (session instanceof NextResponse) {
    return session;
  }

  try {
    const rawBody = (await request.json().catch(() => null)) as unknown;
    const parsed = createAccountSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Dữ liệu tạo khách hàng không hợp lệ.',
          issues: parsed.error.issues,
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { campaign_id, ...accountPayload } = parsed.data;
    const created = campaign_id
      ? await createOpportunity({
          campaign_id,
          account: accountPayload.account,
          contacts: accountPayload.contacts,
          referrer: accountPayload.referrer,
          custom_fields: accountPayload.custom_fields,
        })
      : await createAccount(accountPayload);

    return NextResponse.json(
      { ok: true, data: created },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
