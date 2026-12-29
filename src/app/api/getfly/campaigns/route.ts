import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { listPublicCampaigns } from '@/lib/getfly-client';
import { campaignQuerySchema } from '@/lib/validation';

const CDN_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};

export async function GET(request: NextRequest): Promise<NextResponse> {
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
        { status: 400 }
      );
    }

    const result = await listPublicCampaigns(
      parsed.data.q,
      parsed.data.limit,
      parsed.data.page
    );
    return NextResponse.json(
      { ok: true, data: result },
      { headers: CDN_CACHE_HEADERS }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
