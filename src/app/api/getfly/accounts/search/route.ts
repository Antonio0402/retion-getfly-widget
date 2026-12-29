import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { searchAccounts } from '@/lib/getfly-client';
import { searchQuerySchema } from '@/lib/validation';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = searchQuerySchema.safeParse({
      phone: searchParams.get('phone') ?? searchParams.get('q') ?? '',
      limit: searchParams.get('limit') ?? undefined,
      page: searchParams.get('page') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ?? 'Số điện thoại tìm kiếm không hợp lệ.',
        },
        { status: 400 }
      );
    }

    const result = await searchAccounts(
      parsed.data.phone,
      parsed.data.limit,
      parsed.data.page
    );
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    return handleApiError(error);
  }
}
