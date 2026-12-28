import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { createAccount } from '@/lib/getfly-client';
import { createAccountSchema } from '@/lib/validation';

export async function POST(request: NextRequest): Promise<NextResponse> {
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
        { status: 400 }
      );
    }

    const created = await createAccount(parsed.data);
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
