'use client';

import { useDeferredValue, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  UserMinus,
} from 'lucide-react';
import {
  SEARCH_PAGE_LIMIT,
  useGetflyUsersQuery,
} from '@/hooks/useGetflyQueries';
import type { GetflyUserItem } from '@/types/getfly';

export interface ManagerTargetCustomer {
  accountId: string;
  accountCode: string;
  accountName: string;
  currentManagerId: string | null;
  currentManagerName: string | null;
}

interface ChangeManagerSectionProps {
  target: ManagerTargetCustomer;
  getflyConfigured: boolean | null;
  isSubmitting: boolean;
  mutationError: string | null;
  onAssign: (user: GetflyUserItem | null) => void;
}

/**
 * Compact modal panel to search Getfly staff and reassign (or unassign via ID 0)
 * the manager of an existing customer within the 395 x 300 iframe viewport.
 */
export function ChangeManagerSection({
  target,
  getflyConfigured,
  isSubmitting,
  mutationError,
  onAssign,
}: ChangeManagerSectionProps) {
  const [queryInput, setQueryInput] = useState('');
  const [page, setPage] = useState(1);
  const deferredQuery = useDeferredValue(queryInput);

  const usersQuery = useGetflyUsersQuery({
    q: deferredQuery,
    page,
    limit: SEARCH_PAGE_LIMIT,
    enabled: getflyConfigured === true,
  });

  const records = usersQuery.data?.records ?? [];
  const pagination = usersQuery.data?.pagination ?? {
    page,
    total_record: 0,
    total_page: 0,
  };
  const totalPages = Math.max(pagination.total_page || 0, 1);
  const isLoading = usersQuery.isFetching;
  const queryError = usersQuery.error
    ? usersQuery.error instanceof Error
      ? usersQuery.error.message
      : 'Không tải được danh sách nhân viên.'
    : null;
  const displayError = mutationError ?? queryError;

  return (
    <div className="space-y-2">
      <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-800">
        <p className="truncate font-semibold">
          {target.accountName}{' '}
          <span className="font-mono text-[10px] font-normal text-slate-500">
            ({target.accountCode || `#${target.accountId}`})
          </span>
        </p>
        <p className="truncate text-[10px] text-slate-600">
          Phụ trách hiện tại:{' '}
          <span className="font-medium text-slate-800">
            {target.currentManagerName ||
              (target.currentManagerId && target.currentManagerId !== '0'
                ? `ID #${target.currentManagerId}`
                : 'Chưa phân công')}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search className="pointer-events-none absolute left-2 h-3 w-3 text-slate-400" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => {
              setQueryInput(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm tên, phòng ban, email..."
            className="w-full rounded-md border border-slate-300 py-1 pr-6 pl-6 text-xs focus:border-orange-500 focus:outline-none"
          />
          {isLoading ? (
            <Loader2 className="absolute right-2 h-3 w-3 animate-spin text-orange-600" />
          ) : null}
        </div>

        <button
          type="button"
          disabled={isSubmitting || getflyConfigured !== true}
          onClick={() => onAssign(null)}
          title="Chuyển về không ai phụ trách (account_manager = 0)"
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          <UserMinus className="h-3 w-3" />
          Bỏ PT
        </button>
      </div>

      {getflyConfigured === false ? (
        <div className="flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] text-red-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>Chưa cấu hình kết nối Getfly CRM.</span>
        </div>
      ) : displayError ? (
        <div className="flex items-start gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] text-red-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>{displayError}</span>
        </div>
      ) : null}

      {records.length === 0 ? (
        <p className="py-4 text-center text-[11px] text-slate-500">
          {isLoading
            ? 'Đang tải danh sách nhân viên...'
            : 'Không tìm thấy nhân viên phù hợp.'}
        </p>
      ) : (
        <div className="space-y-1">
          {records.map((user) => {
            const isCurrent =
              target.currentManagerId !== null &&
              String(target.currentManagerId) === String(user.id);
            return (
              <button
                key={user.id}
                type="button"
                disabled={isSubmitting}
                onClick={() => onAssign(user)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition disabled:opacity-50 ${
                  isCurrent
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-orange-300 hover:bg-white'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{user.name}</p>
                  <p className="truncate text-[10px] text-slate-500">
                    ID: <span className="font-mono">{user.id}</span>
                    {user.dept_name ? ` · ${user.dept_name}` : ''}
                  </p>
                </div>
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-orange-600" />
                ) : isCurrent ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : null}
              </button>
            );
          })}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-1 text-[10px] text-slate-600">
              <span>
                Trang {page} / {totalPages} ({pagination.total_record} nhân
                viên)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  className="rounded border border-slate-200 p-0.5 hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || isLoading}
                  onClick={() =>
                    setPage((prev) => Math.min(prev + 1, totalPages))
                  }
                  className="rounded border border-slate-200 p-0.5 hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Trang sau"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
