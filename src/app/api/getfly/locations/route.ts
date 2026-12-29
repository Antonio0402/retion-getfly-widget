import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getDistricts, getProvinces } from '@/lib/getfly-client';

const CDN_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const countryId = searchParams.get('country_id')?.trim();
    const provinceId = searchParams.get('province_id')?.trim();

    if (provinceId) {
      const districts = await getDistricts(provinceId);
      return NextResponse.json(
        { ok: true, type: 'districts', items: districts },
        { headers: CDN_CACHE_HEADERS }
      );
    }

    if (countryId) {
      const provinces = await getProvinces(countryId);
      return NextResponse.json(
        { ok: true, type: 'provinces', items: provinces },
        { headers: CDN_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: 'Cần truyền tham số country_id hoặc province_id.',
      },
      { status: 400 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
