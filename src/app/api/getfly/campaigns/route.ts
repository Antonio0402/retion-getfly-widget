import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { listPublicCampaigns } from '@/lib/getfly-client';
import { campaignQuerySchema } from '@/lib/validation';
import { requireWidgetSession } from '@/lib/widget-auth';

const PRIVATE_CACHE_HEADERS = {
  'Cache-Control': 'private, max-age=60',
};

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = requireWidgetSession(request);
  if (session instanceof NextResponse) {
    return session;
  }

  try {
    const { searchParams } = new URL(request.url);
    const parsed = campaignQuerySchema.safeParse({
      q: searchParams.get('q') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
      page: searchParams.get('page') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Tham số tìm kiếm chiến dịch không hợp lệ.',
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const result = await listPublicCampaigns(
      parsed.data.q,
      parsed.data.limit,
      parsed.data.page
    );
    return NextResponse.json(
      { ok: true, data: result },
      { headers: PRIVATE_CACHE_HEADERS }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
