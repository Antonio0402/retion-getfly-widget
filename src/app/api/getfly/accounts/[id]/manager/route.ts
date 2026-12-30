import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { changeAccountManager } from '@/lib/getfly-client';
import { changeManagerSchema } from '@/lib/validation';
import { requireWidgetSession } from '@/lib/widget-auth';

interface RouteContext {
  params: Promise<{ id: string }>;
}

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  const session = requireWidgetSession(request);
  if (session instanceof NextResponse) {
    return session;
  }

  try {
    const { id } = await context.params;
    const rawBody = (await request.json().catch(() => null)) as unknown;
    const parsed = changeManagerSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Dữ liệu đổi người phụ trách không hợp lệ.',
          issues: parsed.error.issues,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await changeAccountManager(id, parsed.data.account_manager);
    return NextResponse.json(
      { ok: true, data: result },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
