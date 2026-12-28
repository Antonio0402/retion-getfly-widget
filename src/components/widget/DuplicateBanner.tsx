'use client';

import { AlertTriangle, ExternalLink, RefreshCw, X } from 'lucide-react';
import type { GetflyAccountListItem } from '@/types/getfly';

interface DuplicateBannerProps {
  matches: GetflyAccountListItem[];
  getflyBaseUrl: string | null;
  loadingDetailId: string | null;
  onSelectForUpdate: (accountId: string) => void;
  onDismiss: () => void;
}

export function DuplicateBanner({
  matches,
  getflyBaseUrl,
  loadingDetailId,
  onSelectForUpdate,
  onDismiss,
}: DuplicateBannerProps) {
  if (matches.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>Tìm thấy {matches.length} khách hàng trùng trên Getfly</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          title="Bỏ qua, tạo khách hàng mới"
          className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2 space-y-2">
        {matches.slice(0, 3).map((item) => {
          const isLoading = loadingDetailId === item.account_id;
          const profileUrl = getflyBaseUrl
            ? `${getflyBaseUrl}/account/detail/${encodeURIComponent(item.account_id)}`
            : null;

          return (
            <div
              key={item.account_id}
              className="rounded-lg border border-amber-200 bg-white p-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {item.account_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Mã: <span className="font-mono">{item.account_code}</span>
                    {item.phone ? ` · ${item.phone}` : ''}
                  </p>
                  {item.email && (
                    <p className="truncate text-[11px] text-slate-500">
                      {item.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(loadingDetailId)}
                  onClick={() => onSelectForUpdate(item.account_id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`}
                  />
                  {isLoading ? 'Đang tải...' : 'Cập nhật KH này'}
                </button>

                {profileUrl && (
                  <a
                    href={profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Mở Getfly
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
