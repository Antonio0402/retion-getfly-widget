import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { searchAccounts } from '@/lib/getfly-client';
import { searchQuerySchema } from '@/lib/validation';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = searchParams.get('q') ?? '';
    const parsed = searchQuerySchema.safeParse({ q: rawQuery });

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Từ khóa tìm kiếm không hợp lệ.',
        },
        { status: 400 }
      );
    }

    const result = await searchAccounts(parsed.data.q, 10, 1);
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    return handleApiError(error);
  }
}
