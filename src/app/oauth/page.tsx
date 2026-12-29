'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Lock, AlertCircle, Loader2 } from 'lucide-react';
import {
  useHealthQuery,
  useRetionOAuthMutation,
} from '@/hooks/useGetflyQueries';

function cleanQueryValue(value: string | null): string {
  const trimmed = (value ?? '').trim();
  return trimmed === 'undefined' ? '' : trimmed;
}

function resolveOpenerTargetOrigin(): string {
  if (typeof window === 'undefined' || !document.referrer) {
    return '*';
  }
  try {
    const refOrigin = new URL(document.referrer).origin;
    const host = new URL(refOrigin).hostname.toLowerCase();
    if (
      refOrigin === window.location.origin ||
      host === 'retion.ai' ||
      host.endsWith('.retion.ai') ||
      host === 'botbanhang.vn' ||
      host.endsWith('.botbanhang.vn')
    ) {
      return refOrigin;
    }
  } catch {
    // Fall back when document.referrer cannot be parsed.
  }
  return '*';
}

function OAuthPopupContent() {
  const searchParams = useSearchParams();
  const accessToken = cleanQueryValue(searchParams.get('access_token'));
  const pageId = cleanQueryValue(searchParams.get('page_id'));

  const healthQuery = useHealthQuery();
  const oauthMutation = useRetionOAuthMutation();

  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  const health = healthQuery.data ?? null;
  const loading = healthQuery.isPending;
  const submitting = oauthMutation.isPending;
  const displayedError =
    error ??
    (healthQuery.isError
      ? 'Không kiểm tra được trạng thái kết nối Getfly CRM.'
      : null);

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!accessToken) {
      setError(
        'Thiếu access_token trên URL. Hãy mở cửa sổ này từ nút Cài đặt trên Retion.'
      );
      return;
    }

    setError(null);
    try {
      await oauthMutation.mutateAsync({
        access_token: accessToken,
        ...(health?.requiresPasscode ? { passcode } : {}),
      });

      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(
          {
            from: 'GETFLY_WIDGET_OAUTH',
            type: 'OAUTH_SUCCESS',
            status: 'connected',
          },
          resolveOpenerTargetOrigin()
        );
      }

      setConnected(true);
      setTimeout(() => {
        if (window.opener && !window.opener.closed) {
          window.close();
        }
      }, 900);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : 'Có lỗi xảy ra khi xác nhận kết nối với Retion.'
      );
    }
  };

  const canSubmit =
    !submitting && Boolean(health?.getflyConfigured) && Boolean(accessToken);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-bold text-slate-900">
          Kết nối Getfly CRM với Retion Page
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Xác nhận cài đặt Widget Getfly CRM v4.0 cho trang của bạn trên Retion
          {pageId ? ` (Page ID: ${pageId})` : ''}.
        </p>

        {loading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-orange-600" />
            Đang kiểm tra kết nối Getfly CRM...
          </div>
        ) : connected ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Đã xác nhận kết nối thành công!
            </div>
            <p className="mt-1 text-xs text-emerald-800">
              Bạn có thể đóng cửa sổ này nếu trình duyệt không tự đóng.
            </p>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="mt-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <p className="font-medium text-slate-700">Hệ thống đích:</p>
              <p className="mt-0.5 font-mono text-slate-900">
                {health?.getflyConfigured
                  ? health.getflyBaseUrl
                  : 'Chưa cấu hình GETFLY_BASE_URL'}
              </p>
            </div>

            {!accessToken ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Không tìm thấy tham số <code>access_token</code> trên URL. Vui
                  lòng mở cửa sổ này từ bước <strong>Cài đặt Widget</strong>{' '}
                  trên Retion.
                </span>
              </div>
            ) : null}

            {!health?.getflyConfigured ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Máy chủ chưa cấu hình <code>GETFLY_BASE_URL</code> và{' '}
                  <code>GETFLY_API_KEY</code>. Hãy thêm biến môi trường trước khi
                  sử dụng.
                </span>
              </div>
            ) : null}

            {health?.requiresPasscode ? (
              <div>
                <label
                  htmlFor="admin-passcode"
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700"
                >
                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                  Mã xác thực quản trị viên
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Nhập mã xác thực..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
            ) : null}

            {displayedError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {displayedError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={!canSubmit}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Xác nhận kết nối Page với Getfly CRM
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function OAuthPopupPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-xs text-slate-500">
          Đang mở cửa sổ xác thực Retion...
        </main>
      }
    >
      <OAuthPopupContent />
    </Suspense>
  );
}
