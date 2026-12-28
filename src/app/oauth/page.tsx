'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, AlertCircle, Loader2 } from 'lucide-react';

interface HealthPayload {
  ok: boolean;
  getflyConfigured: boolean;
  getflyBaseUrl: string | null;
  requiresPasscode: boolean;
}

export default function OAuthPopupPage() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: HealthPayload) => setHealth(data))
      .catch(() => setError('Không kiểm tra được trạng thái kết nối Getfly CRM.'))
      .finally(() => setLoading(false));
  }, []);

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (health?.requiresPasscode) {
        const verifyRes = await fetch('/api/health', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode }),
        });
        const verifyData = (await verifyRes.json()) as {
          ok: boolean;
          error?: string;
        };
        if (!verifyRes.ok || !verifyData.ok) {
          setError(verifyData.error ?? 'Mã xác thực không hợp lệ.');
          setSubmitting(false);
          return;
        }
      }

      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(
          {
            from: 'GETFLY_WIDGET_OAUTH',
            type: 'OAUTH_SUCCESS',
            status: 'connected',
          },
          '*'
        );
      }

      setConnected(true);
      setTimeout(() => {
        if (window.opener && !window.opener.closed) {
          window.close();
        }
      }, 900);
    } catch {
      setError('Có lỗi xảy ra khi xác nhận kết nối.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-bold text-slate-900">
          Kết nối Getfly CRM với Retion Page
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Cửa sổ xác thực cài đặt Widget Getfly CRM v4.0 cho trang của bạn trên Retion.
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

            {!health?.getflyConfigured && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Máy chủ chưa cấu hình <code>GETFLY_BASE_URL</code> và{' '}
                  <code>GETFLY_API_KEY</code>. Hãy thêm biến môi trường trước khi sử dụng.
                </span>
              </div>
            )}

            {health?.requiresPasscode && (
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
            )}

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !health?.getflyConfigured}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Xác nhận kết nối Page với Getfly CRM
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
