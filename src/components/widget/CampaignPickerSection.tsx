'use client';

import { useDeferredValue, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import {
  SEARCH_PAGE_LIMIT,
  useGetflyCampaignsQuery,
} from '@/hooks/useGetflyQueries';
import type { GetflyCampaignItem } from '@/types/getfly';

interface CampaignPickerSectionProps {
  selectedCampaign: GetflyCampaignItem | null;
  getflyConfigured: boolean | null;
  onSelect: (campaign: GetflyCampaignItem) => void;
  onClear: () => void;
}

/**
 * Compact paginated Getfly campaign picker sized for the 395 x 300 WidgetModal.
 */
export function CampaignPickerSection({
  selectedCampaign,
  getflyConfigured,
  onSelect,
  onClear,
}: CampaignPickerSectionProps) {
  const [queryInput, setQueryInput] = useState('');
  const [page, setPage] = useState(1);
  const deferredQuery = useDeferredValue(queryInput);

  const campaignsQuery = useGetflyCampaignsQuery({
    q: deferredQuery,
    page,
    limit: SEARCH_PAGE_LIMIT,
    enabled: getflyConfigured === true,
  });

  const records = campaignsQuery.data?.records ?? [];
  const pagination = campaignsQuery.data?.pagination ?? {
    page,
    total_record: 0,
    total_page: 0,
  };
  const totalPages = Math.max(pagination.total_page || 0, 1);
  const isLoading = campaignsQuery.isFetching;
  const errorMessage = campaignsQuery.error
    ? campaignsQuery.error instanceof Error
      ? campaignsQuery.error.message
      : 'Không tải được danh sách chiến dịch.'
    : null;

  return (
    <div className="space-y-2.5">
      {selectedCampaign ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-950">
          <div className="min-w-0">
            <span className="font-semibold">Đang chọn: </span>
            <span className="truncate">{selectedCampaign.campaign_name}</span>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="widget-pressable inline-flex shrink-0 items-center gap-1 rounded-md border border-orange-300 bg-white px-2 py-1 text-[11px] font-medium text-orange-800 hover:bg-orange-100"
          >
            <X className="h-3 w-3" />
            Bỏ chọn
          </button>
        </div>
      ) : null}

      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={queryInput}
          onChange={(e) => {
            setQueryInput(e.target.value);
            setPage(1);
          }}
          placeholder="Lọc theo tên hoặc ID chiến dịch..."
          className="w-full rounded-lg border border-slate-300 py-2 pr-8 pl-8 text-sm focus:border-orange-500 focus:outline-none"
        />
        {isLoading ? (
          <Loader2 className="absolute right-2.5 h-4 w-4 animate-spin text-orange-600" />
        ) : null}
      </div>

      {getflyConfigured === false ? (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>Chưa cấu hình kết nối Getfly CRM.</span>
        </div>
      ) : errorMessage ? (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      ) : records.length === 0 ? (
        <p className="py-5 text-center text-xs text-slate-500">
          {isLoading
            ? 'Đang tải danh sách chiến dịch...'
            : 'Không tìm thấy chiến dịch phù hợp.'}
        </p>
      ) : (
        <div className="space-y-1.5">
          {records.map((item) => {
            const isSelected =
              selectedCampaign?.campaign_id === item.campaign_id;
            return (
              <button
                key={item.campaign_id}
                type="button"
                onClick={() => onSelect(item)}
                className={`widget-pressable flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left ${
                  isSelected
                    ? 'border-orange-400 bg-orange-50 text-orange-950'
                    : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-orange-300 hover:bg-white'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {item.campaign_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    ID: <span className="font-mono">{item.campaign_id}</span>
                  </p>
                </div>
                {isSelected ? (
                  <Check className="h-4 w-4 shrink-0 text-orange-600" />
                ) : null}
              </button>
            );
          })}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-1.5 text-xs text-slate-600">
              <span>
                Trang {page} / {totalPages} ({pagination.total_record} chiến
                dịch)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  className="widget-pressable rounded-md border border-slate-200 p-1 hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || isLoading}
                  onClick={() =>
                    setPage((prev) => Math.min(prev + 1, totalPages))
                  }
                  className="widget-pressable rounded-md border border-slate-200 p-1 hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Trang sau"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
