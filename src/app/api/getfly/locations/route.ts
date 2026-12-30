import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getDistricts, getProvinces } from '@/lib/getfly-client';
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
    const countryId = searchParams.get('country_id')?.trim();
    const provinceId = searchParams.get('province_id')?.trim();

    if (provinceId) {
      const districts = await getDistricts(provinceId);
      return NextResponse.json(
        { ok: true, type: 'districts', items: districts },
        { headers: PRIVATE_CACHE_HEADERS }
      );
    }

    if (countryId) {
      const provinces = await getProvinces(countryId);
      return NextResponse.json(
        { ok: true, type: 'provinces', items: provinces },
        { headers: PRIVATE_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: 'Cần truyền tham số country_id hoặc province_id.',
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
