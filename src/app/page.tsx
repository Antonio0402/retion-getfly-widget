"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  ShieldCheck,
  Settings,
} from "lucide-react";

interface HealthStatus {
  ok: boolean;
  getflyConfigured: boolean;
  getflyBaseUrl: string | null;
  retionSecretConfigured: boolean;
  retionDecodeEndpointConfigured: boolean;
  requiresPasscode: boolean;
  mockModeEnabled: boolean;
}

export default function SetupHomePage() {
  const [origin, setOrigin] = useState<string>(
    "https://your-domain.vercel.app",
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: HealthStatus) => setHealth(data))
      .catch(() => setHealth(null));
  }, []);

  const widgetUrl = `${origin}/widget`;
  const oauthUrl = `${origin}/oauth`;

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
              <Settings className="h-3.5 w-3.5" />
              Widget đồng bộ Retion Chat · Getfly CRM v4.0 từ JW
            </span>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Cấu hình tích hợp Retion &rarr; Getfly CRM
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Sao chép hai đường dẫn bên dưới vào màn hình{" "}
              <span className="font-medium text-slate-800">
                Chợ ứng dụng &rarr; Đã tạo &rarr; Tạo mới ứng dụng của riêng bạn
              </span>{" "}
              trên{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
                chat.retion.ai
              </code>
              .
            </p>
          </div>
          <Link
            href="/widget"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
          >
            Mở giao diện Widget
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>

        <section className="mt-6 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Url của ứng dụng (Iframe)
              </span>
              <button
                type="button"
                onClick={() => copyText("widget", widgetUrl)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {copiedField === "widget" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Sao chép
                  </>
                )}
              </button>
            </div>
            <p className="mt-1.5 break-all font-mono text-sm font-medium text-slate-900">
              {widgetUrl}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Url đăng nhập (OAuth)
              </span>
              <button
                type="button"
                onClick={() => copyText("oauth", oauthUrl)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {copiedField === "oauth" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Sao chép
                  </>
                )}
              </button>
            </div>
            <p className="mt-1.5 break-all font-mono text-sm font-medium text-slate-900">
              {oauthUrl}
            </p>
          </div>
        </section>

        <section className="mt-6">
          <h2 className="text-sm font-semibold text-slate-800">
            Trạng thái kết nối hệ thống
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5">
              {health?.getflyConfigured ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">
                  Getfly CRM API v4.0 (/api/v3/)
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-600">
                  {health?.getflyConfigured
                    ? `Đã cấu hình: ${health.getflyBaseUrl}`
                    : "Chưa cấu hình GETFLY_BASE_URL / GETFLY_API_KEY trong .env"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5">
              <ShieldCheck
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  health?.retionSecretConfigured
                    ? "text-emerald-600"
                    : "text-slate-400"
                }`}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">
                  Retion Secret &amp; Giải mã Token
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {health?.retionDecodeEndpointConfigured
                    ? "Đã bật RETION_DECODE_ENDPOINT"
                    : health?.retionSecretConfigured
                      ? "Đã có RETION_SECRET_KEY (đọc JWT payload)"
                      : "Chưa cấu hình Secret (vẫn dùng được Debug Inspector & Mock Mode)"}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-900">
          <p className="font-semibold">Lưu ý khi khai báo trên Retion:</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>
              Bắt buộc chạy trên <strong>HTTPS</strong> (Vercel / Cloudflare /
              Tunnel) để không bị trình duyệt chặn iframe.
            </li>
            <li>
              URL điền vào Retion <strong>không gắn querystring</strong> (
              <code>?abc=1</code>).
            </li>
            <li>
              Nên bật đủ 5 quyền:{" "}
              <em>
                Hồ sơ công khai, Nhắn tin, Dữ liệu liên lạc, Dữ liệu nhãn dán,
                Ghi chú
              </em>{" "}
              và bật tùy chọn <strong>Sử dụng postMessage</strong>.
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
