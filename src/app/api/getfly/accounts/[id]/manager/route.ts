import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { changeAccountManager } from '@/lib/getfly-client';
import { changeManagerSchema } from '@/lib/validation';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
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
        { status: 400 }
      );
    }

    const result = await changeAccountManager(id, parsed.data.account_manager);
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    return handleApiError(error);
  }
}
