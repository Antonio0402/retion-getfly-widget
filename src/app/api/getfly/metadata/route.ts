import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getAllMetadata } from '@/lib/getfly-client';

const CDN_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};

export async function GET(): Promise<NextResponse> {
  try {
    const metadata = await getAllMetadata();
    const headers =
      metadata.warnings.length === 0
        ? CDN_CACHE_HEADERS
        : { 'Cache-Control': 'no-store' };

    return NextResponse.json({ ok: true, data: metadata }, { headers });
  } catch (error) {
    return handleApiError(error);
  }
}
