import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getAllMetadata, getGetflyConfig } from '@/lib/getfly-client';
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
    const metadata = await getAllMetadata();
    let baseUrl: string | null = null;
    try {
      baseUrl = getGetflyConfig().baseUrl;
    } catch {
      baseUrl = null;
    }

    const headers =
      metadata.warnings.length === 0
        ? PRIVATE_CACHE_HEADERS
        : { 'Cache-Control': 'no-store' };

    return NextResponse.json(
      { ok: true, data: metadata, baseUrl },
      { headers }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
