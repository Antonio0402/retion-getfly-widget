import { NextResponse } from 'next/server';
import { GetflyApiError, GetflyConfigError } from '@/lib/getfly-client';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

/**
 * Converts known server errors into consistent JSON error responses without
 * leaking sensitive configuration secrets or upstream payloads in production.
 */
export function handleApiError(error: unknown): NextResponse {
  const isProd = process.env.NODE_ENV === 'production';

  if (error instanceof GetflyConfigError) {
    return NextResponse.json(
      {
        ok: false,
        error: error.message,
        code: 'GETFLY_NOT_CONFIGURED',
      },
      { status: error.status, headers: NO_STORE_HEADERS }
    );
  }

  if (error instanceof GetflyApiError) {
    return NextResponse.json(
      {
        ok: false,
        error: error.message,
        code: 'GETFLY_API_ERROR',
        ...(isProd ? {} : { details: error.details }),
      },
      { status: error.status, headers: NO_STORE_HEADERS }
    );
  }

  const message =
    error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
  return NextResponse.json(
    {
      ok: false,
      error: isProd ? 'Đã xảy ra lỗi hệ thống.' : message,
      code: 'INTERNAL_ERROR',
    },
    { status: 500, headers: NO_STORE_HEADERS }
  );
}
