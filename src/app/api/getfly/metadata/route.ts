import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getAllMetadata } from '@/lib/getfly-client';

export async function GET(): Promise<NextResponse> {
  try {
    const metadata = await getAllMetadata();
    return NextResponse.json({ ok: true, data: metadata });
  } catch (error) {
    return handleApiError(error);
  }
}
