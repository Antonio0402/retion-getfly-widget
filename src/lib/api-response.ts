import { NextResponse } from 'next/server';
import { GetflyApiError, GetflyConfigError } from '@/lib/getfly-client';

/**
 * Converts known server errors into consistent JSON error responses without
 * leaking sensitive configuration secrets.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof GetflyConfigError) {
    return NextResponse.json(
      {
        ok: false,
        error: error.message,
        code: 'GETFLY_NOT_CONFIGURED',
      },
      { status: error.status }
    );
  }

  if (error instanceof GetflyApiError) {
    return NextResponse.json(
      {
        ok: false,
        error: error.message,
        code: 'GETFLY_API_ERROR',
        details: error.details,
      },
      { status: error.status }
    );
  }

  const message =
    error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
  return NextResponse.json(
    {
      ok: false,
      error: message,
      code: 'INTERNAL_ERROR',
    },
    { status: 500 }
  );
}
