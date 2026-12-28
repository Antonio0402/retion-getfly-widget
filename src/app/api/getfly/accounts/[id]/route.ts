import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getAccountDetail, updateAccount } from '@/lib/getfly-client';
import { updateAccountSchema } from '@/lib/validation';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const customFieldParam = searchParams.get('custom_field_list')?.trim();
    const customFieldList = customFieldParam
      ? customFieldParam
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : undefined;

    const detail = await getAccountDetail(id, customFieldList);
    return NextResponse.json({ ok: true, data: detail });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const rawBody = (await request.json().catch(() => null)) as unknown;
    const parsed = updateAccountSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Dữ liệu cập nhật khách hàng không hợp lệ.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const updated = await updateAccount(id, parsed.data);
    return NextResponse.json({ ok: true, data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
