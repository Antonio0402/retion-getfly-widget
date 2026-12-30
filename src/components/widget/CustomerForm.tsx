'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Search,
  UserPlus,
  Save,
  RotateCcw,
  SlidersHorizontal,
  Users,
  FileText,
  Bug,
  ExternalLink,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  UserCog,
  Lock,
} from 'lucide-react';
import {
  SEARCH_PAGE_LIMIT,
  useChangeAccountManagerMutation,
  useFetchAccountDetailMutation,
  useGetflyAccountSearchQuery,
  useGetflyMetadataQuery,
  useHealthQuery,
  useSaveAccountMutation,
} from '@/hooks/useGetflyQueries';
import {
  buildCreateAccountPayload,
  buildUpdateAccountPayload,
  createEmptyFormState,
  extractPrefillFromRetion,
  mapAccountDetailToForm,
} from '@/lib/mappers';
import { ApiClientError } from '@/lib/query-keys';
import { getMissingRequiredFields } from '@/lib/required-fields';
import type {
  GetflyCampaignItem,
  GetflyMetadataBundle,
  GetflyUserItem,
} from '@/types/getfly';
import type { WidgetContactRow, WidgetFormState } from '@/types/retion';
import type { ManagerTargetCustomer } from './ChangeManagerSection';
import { useRetionContext } from './useRetionContext';
import { WidgetModal } from './WidgetModal';
import { WidgetSelect } from './WidgetSelect';

const GENDER_OPTIONS = [
  { value: '1', label: 'Nữ' },
  { value: '2', label: 'Nam' },
];

const ModalFallback = () => (
  <div className="py-4 text-center text-[11px] text-slate-400">Đang tải...</div>
);

// Dynamically load modal-only panels to keep the initial 395 x 300 iframe bundle lean.
const CampaignPickerSection = dynamic(
  () =>
    import('./CampaignPickerSection').then((mod) => mod.CampaignPickerSection),
  { loading: ModalFallback }
);
const ChangeManagerSection = dynamic(
  () =>
    import('./ChangeManagerSection').then((mod) => mod.ChangeManagerSection),
  { loading: ModalFallback }
);
const ContactsSection = dynamic(
  () => import('./ContactsSection').then((mod) => mod.ContactsSection),
  { loading: ModalFallback }
);
const DebugInspector = dynamic(
  () => import('./DebugInspector').then((mod) => mod.DebugInspector),
  { loading: ModalFallback }
);
const DynamicCustomFields = dynamic(
  () => import('./DynamicCustomFields').then((mod) => mod.DynamicCustomFields),
  { loading: ModalFallback }
);
const LocationCascader = dynamic(
  () => import('./LocationCascader').then((mod) => mod.LocationCascader),
  { loading: ModalFallback }
);

type ActiveModal =
  | null
  | 'search'
  | 'campaign'
  | 'manager'
  | 'details'
  | 'contacts'
  | 'custom_fields'
  | 'debug';

const EMPTY_METADATA: GetflyMetadataBundle = {
  types: [],
  industries: [],
  sources: [],
  customFields: [],
  countries: [],
  warnings: [],
};

export function CustomerForm() {
  const {
    customerInfo,
    sourceMode,
    sessionStatus,
    sessionError,
    resolvingToken,
    tokenWarning,
    debugEvents,
    pushDebugEvent,
  } = useRetionContext();

  const isAuthenticated = sessionStatus === 'authenticated';

  // Parallel startup queries only run once the Retion session is verified.
  const healthQuery = useHealthQuery();
  const metadataQuery = useGetflyMetadataQuery(
    isAuthenticated && healthQuery.data?.getflyConfigured !== false
  );

  const getflyConfigured = healthQuery.data
    ? healthQuery.data.getflyConfigured
    : healthQuery.isError
      ? false
      : null;
  const getflyBaseUrl = metadataQuery.data?.baseUrl ?? null;
  const metadata = metadataQuery.data?.metadata ?? EMPTY_METADATA;
  const loadingMetadata =
    isAuthenticated && metadataQuery.isPending && getflyConfigured !== false;

  const [form, setForm] = useState<WidgetFormState>(createEmptyFormState);
  const [contactsDirty, setContactsDirty] = useState(false);

  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editingAccountCode, setEditingAccountCode] = useState<string | null>(
    null
  );
  const [editingManagerId, setEditingManagerId] = useState<string | null>(null);
  const [editingManagerName, setEditingManagerName] = useState<string | null>(
    null
  );
  const [managerTarget, setManagerTarget] =
    useState<ManagerTargetCustomer | null>(null);
  const [managerError, setManagerError] = useState<string | null>(null);
  const [selectedCampaign, setSelectedCampaign] =
    useState<GetflyCampaignItem | null>(null);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [activeSearchPhone, setActiveSearchPhone] = useState('');
  const [searchPage, setSearchPage] = useState(1);
  const [duplicateDismissed, setDuplicateDismissed] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const isCreateMode = !editingAccountId;
  // Derive missing mandatory fields during render instead of storing in state.
  const missingCreateFields = isCreateMode
    ? getMissingRequiredFields(form)
    : [];
  let missingMainCount = 0;
  let missingDetailsCount = 0;
  let missingCustomCount = 0;
  for (const field of missingCreateFields) {
    if (field.section === 'main') {
      missingMainCount += 1;
    } else if (field.section === 'details') {
      missingDetailsCount += 1;
    } else {
      missingCustomCount += 1;
    }
  }

  const searchQuery = useGetflyAccountSearchQuery({
    phone: activeSearchPhone,
    page: searchPage,
    limit: SEARCH_PAGE_LIMIT,
    enabled: isAuthenticated && getflyConfigured === true,
  });

  const detailMutation = useFetchAccountDetailMutation();
  const saveMutation = useSaveAccountMutation();
  const changeManagerMutation = useChangeAccountManagerMutation();

  const duplicateMatches = searchQuery.data?.records ?? [];
  const searchPagination = searchQuery.data?.pagination ?? {
    page: searchPage,
    total_record: 0,
    total_page: 0,
  };
  const searchingDuplicates = searchQuery.isFetching;
  const searchError = searchQuery.error
    ? searchQuery.error instanceof Error
      ? searchQuery.error.message
      : 'Không thể tìm kiếm khách hàng.'
    : null;

  useEffect(() => {
    if (!activeSearchPhone || (!searchQuery.data && !searchQuery.error)) {
      return;
    }
    pushDebugEvent(
      'getfly_api',
      `Tìm trùng SĐT "${activeSearchPhone}" (p${searchPage})`,
      searchQuery.error
        ? { error: searchError }
        : { data: searchQuery.data }
    );
  }, [
    activeSearchPhone,
    pushDebugEvent,
    searchError,
    searchPage,
    searchQuery.data,
    searchQuery.error,
  ]);

  useEffect(() => {
    if (!customerInfo) {
      return;
    }

    const prefilled = extractPrefillFromRetion(customerInfo);
    setForm(prefilled);
    setContactsDirty(false);
    setEditingAccountId(null);
    setEditingAccountCode(null);
    setSelectedCampaign(null);
    setSubmitSuccess(null);
    setSubmitError(null);
    setSubmitAttempted(false);
    setDuplicateDismissed(false);

    const autoPhone = prefilled.phone_office.trim();
    setSearchTerm(autoPhone);
    setActiveSearchPhone(autoPhone);
    setSearchPage(1);
  }, [customerInfo]);

  const handleRunSearch = (phone: string, page = 1) => {
    const clean = phone.trim();
    if (!clean || getflyConfigured === false) {
      return;
    }
    setDuplicateDismissed(false);
    setSearchPage(page);
    if (clean === activeSearchPhone && page === searchPage) {
      void searchQuery.refetch();
      return;
    }
    setActiveSearchPhone(clean);
  };

  const handleLoadForUpdate = async (accountId: string) => {
    setLoadingDetailId(accountId);
    setSubmitError(null);
    setSubmitSuccess(null);
    setSubmitAttempted(false);

    try {
      const customFieldNames = metadata.customFields
        .map((f) => f.field_name)
        .filter(Boolean);
      const { detail, rawResponse } = await detailMutation.mutateAsync({
        accountId,
        customFieldNames,
      });

      pushDebugEvent('getfly_api', `Tải chi tiết KH #${accountId}`, rawResponse);

      const hydrated = mapAccountDetailToForm(
        detail,
        metadata.customFields,
        metadata.sources
      );
      setForm(hydrated);
      setContactsDirty(false);
      setEditingAccountId(detail.info.account_id);
      setEditingAccountCode(detail.info.account_code);
      const rawManagerId =
        detail.info.account_manager !== null &&
        detail.info.account_manager !== undefined
          ? String(detail.info.account_manager).trim()
          : '';
      setEditingManagerId(rawManagerId || null);
      setEditingManagerName(null);
      setDuplicateDismissed(true);
      setActiveModal(null);
    } catch (error) {
      setSubmitError(
        error instanceof ApiClientError
          ? error.message
          : 'Lỗi kết nối khi tải thông tin khách hàng.'
      );
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleSwitchBackToCreate = () => {
    setEditingAccountId(null);
    setEditingAccountCode(null);
    setEditingManagerId(null);
    setEditingManagerName(null);
    setManagerTarget(null);
    setManagerError(null);
    setSelectedCampaign(null);
    setContactsDirty(false);
    setSubmitSuccess(null);
    setSubmitError(null);
    setSubmitAttempted(false);
    if (customerInfo) {
      setForm(extractPrefillFromRetion(customerInfo));
    } else {
      setForm(createEmptyFormState());
    }
  };

  const handleOpenChangeManager = (target: ManagerTargetCustomer) => {
    setManagerError(null);
    setManagerTarget(target);
    setActiveModal('manager');
  };

  const handleAssignManager = async (user: GetflyUserItem | null) => {
    if (!managerTarget) {
      return;
    }
    const nextManagerId = user ? Number(user.id) : 0;
    setManagerError(null);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const { endpoint, rawResponse } =
        await changeManagerMutation.mutateAsync({
          accountId: managerTarget.accountId,
          accountManagerId: nextManagerId,
        });

      pushDebugEvent('getfly_api', `POST ${endpoint}`, {
        request: { account_manager: nextManagerId },
        response: rawResponse,
      });

      const label = user ? `${user.name} (ID #${user.id})` : 'Chưa phân công';
      if (editingAccountId === managerTarget.accountId) {
        setEditingManagerId(String(nextManagerId));
        setEditingManagerName(user ? user.name : 'Chưa phân công');
      }
      setManagerTarget((prev) =>
        prev
          ? {
              ...prev,
              currentManagerId: String(nextManagerId),
              currentManagerName: user ? user.name : 'Chưa phân công',
            }
          : null
      );
      setSubmitSuccess(
        `Đã đổi người phụ trách KH ${managerTarget.accountCode || `#${managerTarget.accountId}`} sang ${label}.`
      );
      setActiveModal(null);
    } catch (error) {
      setManagerError(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể đổi người phụ trách trên Getfly CRM.'
      );
    }
  };

  const toggleAccountType = (typeId: string) => {
    setForm((prev) => {
      const exists = prev.account_types.includes(typeId);
      return {
        ...prev,
        account_types: exists
          ? prev.account_types.filter((id) => id !== typeId)
          : [...prev.account_types, typeId],
      };
    });
  };

  const handleContactsChange = (nextContacts: WidgetContactRow[]) => {
    setContactsDirty(true);
    setForm((prev) => ({ ...prev, contacts: nextContacts }));
  };

  const handleCustomFieldChange = (
    fieldName: string,
    value: string | boolean
  ) => {
    setForm((prev) => ({
      ...prev,
      custom_fields: {
        ...prev.custom_fields,
        [fieldName]: value,
      },
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    const isUpdate = Boolean(editingAccountId);
    if (isUpdate) {
      if (!form.account_name.trim()) {
        setSubmitError('Vui lòng nhập Tên khách hàng (bắt buộc).');
        return;
      }
    } else if (missingCreateFields.length > 0) {
      setSubmitAttempted(true);
      const labels = missingCreateFields.map((f) => f.label).join(', ');
      setSubmitError(
        `Thiếu ${missingCreateFields.length} trường bắt buộc: ${labels}`
      );

      // Jump straight to the first closed modal with missing required fields
      // once the visible main fields are filled.
      if (missingMainCount === 0) {
        if (missingDetailsCount > 0) {
          setActiveModal('details');
        } else if (missingCustomCount > 0 && metadata.customFields.length > 0) {
          setActiveModal('custom_fields');
        }
      }
      return;
    }

    try {
      const campaignPatch = selectedCampaign
        ? { campaign_id: selectedCampaign.campaign_id }
        : {};
      const variables = isUpdate
        ? {
            mode: 'update' as const,
            accountId: editingAccountId!,
            payload: {
              ...buildUpdateAccountPayload(
                form,
                contactsDirty,
                metadata.customFields,
                metadata.sources
              ),
              ...campaignPatch,
            },
          }
        : {
            mode: 'create' as const,
            payload: {
              ...buildCreateAccountPayload(
                form,
                metadata.customFields,
                metadata.sources
              ),
              ...campaignPatch,
            },
          };

      const { method, endpoint, rawResponse } =
        await saveMutation.mutateAsync(variables);

      pushDebugEvent('getfly_api', `${method} ${endpoint}`, {
        request: variables.payload,
        response: rawResponse,
      });

      const campaignSuffix = selectedCampaign
        ? ` & gắn chiến dịch "${selectedCampaign.campaign_name}"`
        : '';
      setSubmitSuccess(
        isUpdate
          ? `Đã cập nhật KH ${editingAccountCode ?? `#${editingAccountId}`}${campaignSuffix}.`
          : `Đã tạo KH "${form.account_name.trim()}"${campaignSuffix}!`
      );
      if (isUpdate) {
        setContactsDirty(false);
      } else {
        setSubmitAttempted(false);
      }
    } catch (error) {
      setSubmitError(
        error instanceof ApiClientError
          ? error.message
          : 'Lỗi kết nối khi gửi dữ liệu lên Getfly CRM.'
      );
    }
  };

  const submitting = saveMutation.isPending;
  const channelBadge =
    customerInfo?.conversation_message?.platform_type ||
    (sourceMode === 'manual' ? 'NHẬP TAY' : 'RETION');
  const duplicateCount = duplicateMatches.length;
  const totalPages = Math.max(searchPagination.total_page || 0, 1);

  if (!isAuthenticated) {
    const isChecking =
      sessionStatus === 'initializing' || sessionStatus === 'verifying';

    return (
      <div className="flex min-h-screen w-full items-center justify-center p-4">
        <div className="w-full rounded-xl border border-slate-200 bg-white p-5 text-center shadow-xs">
          {isChecking ? (
            <div className="flex flex-col items-center gap-2.5 py-4">
              <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
              <p className="text-sm font-medium text-slate-700">
                Đang xác thực phiên Retion Chat...
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                <Lock className="h-5 w-5" />
              </div>
              <h1 className="text-sm font-bold text-slate-900">
                Widget chỉ khả dụng bên trong Retion Chat
              </h1>
              <p className="text-xs leading-relaxed text-slate-600">
                {sessionError ??
                  'Vui lòng mở Widget từ giao diện hội thoại trên Retion Chat để xác thực phiên làm việc.'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col gap-2.5 p-3">
      {/* Adaptive Header (fits 395 x 300 and taller Retion sidebar cards) */}
      <header className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-bold text-slate-900">
              Getfly CRM
            </h1>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                editingAccountId
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {editingAccountId
                ? `Sửa ${editingAccountCode ?? ''}`
                : 'Tạo mới'}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {customerInfo?.public_profile?.page_name
              ? `${channelBadge} · ${customerInfo.public_profile.page_name}`
              : 'Đồng bộ hội thoại Retion'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveModal('search')}
            title="Tìm kiếm / Kiểm tra trùng"
            className="widget-pressable relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {searchingDuplicates ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-600" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            <span>Tìm</span>
            {!duplicateDismissed && !editingAccountId && duplicateCount > 0 ? (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                {duplicateCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('debug')}
            title="Debug Inspector"
            className="widget-pressable inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <Bug className="h-3.5 w-3.5 text-amber-600" />
            <span>{debugEvents.length}</span>
          </button>
        </div>
      </header>

      {/* Status / Alert Strip */}
      {getflyConfigured === false ||
      resolvingToken ||
      tokenWarning ||
      (!duplicateDismissed && !editingAccountId && duplicateCount > 0) ||
      editingAccountId ? (
        <div className="shrink-0 space-y-1.5">
          {getflyConfigured === false ? (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              <span className="truncate">
                Thiếu <code>GETFLY_BASE_URL</code> / <code>GETFLY_API_KEY</code>
              </span>
            </div>
          ) : null}

          {resolvingToken ? (
            <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span>Đang tải dữ liệu khách hàng từ Retion...</span>
            </div>
          ) : null}

          {tokenWarning ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-snug text-amber-900">
              {tokenWarning}
            </div>
          ) : null}

          {!duplicateDismissed && !editingAccountId && duplicateCount > 0 ? (
            <button
              type="button"
              onClick={() => setActiveModal('search')}
              className="widget-pressable flex w-full items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-left text-xs font-medium text-amber-950 hover:bg-amber-100"
            >
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                Tìm thấy {searchPagination.total_record || duplicateCount} KH
                trùng trên Getfly
              </span>
              <span className="shrink-0 underline">Xem</span>
            </button>
          ) : null}

          {editingAccountId ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <span className="truncate">
                Đang sửa{' '}
                <strong className="font-mono">
                  {editingAccountCode ?? editingAccountId}
                </strong>
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleOpenChangeManager({
                      accountId: editingAccountId,
                      accountCode: editingAccountCode ?? editingAccountId,
                      accountName:
                        form.account_name ||
                        editingAccountCode ||
                        editingAccountId,
                      currentManagerId: editingManagerId,
                      currentManagerName: editingManagerName,
                    })
                  }
                  className="widget-pressable inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <UserCog className="h-3.5 w-3.5" />
                  Đổi PT
                </button>
                <button
                  type="button"
                  onClick={handleSwitchBackToCreate}
                  className="widget-pressable inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Tạo mới
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Essential Form Layout */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-1 flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
      >
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="account-name"
                className="text-xs font-medium text-slate-700"
              >
                Tên khách hàng <span className="text-red-500">*</span>
              </label>
              {loadingMetadata ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Đang tải
                </span>
              ) : null}
            </div>
            <input
              id="account-name"
              type="text"
              required
              value={form.account_name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, account_name: e.target.value }))
              }
              placeholder="Họ tên hoặc doanh nghiệp"
              className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none ${
                submitAttempted && !form.account_name.trim()
                  ? 'border-red-400 bg-red-50/40'
                  : 'border-slate-300 bg-white'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="phone-office"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Số điện thoại{' '}
                {isCreateMode ? <span className="text-red-500">*</span> : null}
              </label>
              <input
                id="phone-office"
                type="tel"
                required={isCreateMode}
                value={form.phone_office}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone_office: e.target.value }))
                }
                placeholder="09xxxxxxxx"
                className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none ${
                  isCreateMode && submitAttempted && !form.phone_office.trim()
                    ? 'border-red-400 bg-red-50/40'
                    : 'border-slate-300 bg-white'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="email@domain.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Balanced 2x2 quick modal triggers */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setActiveModal('campaign')}
              title={
                selectedCampaign
                  ? `Chiến dịch: ${selectedCampaign.campaign_name}`
                  : 'Chọn chiến dịch Getfly'
              }
              className={`widget-pressable inline-flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                selectedCampaign
                  ? 'border-orange-400 bg-orange-50 text-orange-800 hover:bg-orange-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-300 hover:bg-orange-50'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Megaphone className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {selectedCampaign
                    ? selectedCampaign.campaign_name
                    : 'Chiến dịch'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('details')}
              className={`widget-pressable inline-flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                isCreateMode && submitAttempted && missingDetailsCount > 0
                  ? 'border-red-400 bg-red-50 text-red-800 hover:bg-red-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-300 hover:bg-orange-50'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">Chi tiết / Vị trí</span>
              </span>
              {isCreateMode && missingDetailsCount > 0 ? (
                <span className="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {missingDetailsCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('contacts')}
              className="widget-pressable inline-flex min-w-0 items-center justify-between gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:border-orange-300 hover:bg-orange-50"
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Users className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">Liên hệ ({form.contacts.length})</span>
              </span>
            </button>

            {metadata.customFields.length > 0 ? (
              <button
                type="button"
                onClick={() => setActiveModal('custom_fields')}
                className={`widget-pressable inline-flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                  isCreateMode && submitAttempted && missingCustomCount > 0
                    ? 'border-red-400 bg-red-50 text-red-800 hover:bg-red-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-300 hover:bg-orange-50'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">
                    Tùy chỉnh ({metadata.customFields.length})
                  </span>
                </span>
                {isCreateMode && missingCustomCount > 0 ? (
                  <span className="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {missingCustomCount}
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 space-y-2 pt-1">
          {submitError ? (
            <div className="flex max-h-24 items-start gap-2 overflow-y-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{submitError}</span>
            </div>
          ) : null}

          {submitSuccess ? (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{submitSuccess}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || getflyConfigured === false}
            className="widget-pressable flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : editingAccountId ? (
              <Save className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {editingAccountId
              ? 'Lưu cập nhật Getfly CRM'
              : 'Tạo khách hàng trên Getfly CRM'}
          </button>
        </div>
      </form>

      {/* Modal 1: Paginated Phone Search & Duplicate Matches (limit 8 < 10) */}
      <WidgetModal
        open={activeModal === 'search'}
        title="Tìm kiếm / Kiểm tra trùng KH"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              type="tel"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRunSearch(searchTerm, 1);
                }
              }}
              placeholder="Nhập số điện thoại..."
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={
                !searchTerm.trim() || searchingDuplicates || !getflyConfigured
              }
              onClick={() => handleRunSearch(searchTerm, 1)}
              className="widget-pressable inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-900 disabled:opacity-50"
            >
              {searchingDuplicates ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Tìm
            </button>
          </div>

          {searchError ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{searchError}</span>
            </div>
          ) : null}

          {!searchError && duplicateMatches.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-500">
              {searchingDuplicates
                ? 'Đang tìm trên Getfly CRM...'
                : 'Không có kết quả trùng khớp.'}
            </p>
          ) : duplicateMatches.length > 0 ? (
            <div className="space-y-2">
              {duplicateMatches.map((item) => {
                const isLoading = loadingDetailId === item.account_id;
                const profileUrl = getflyBaseUrl
                  ? `${getflyBaseUrl}/account/detail/${encodeURIComponent(item.account_id)}`
                  : null;

                return (
                  <div
                    key={item.account_id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                  >
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.account_name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      <span className="font-mono">{item.account_code}</span>
                      {item.phone ? ` · ${item.phone}` : ''}
                      {item.email ? ` · ${item.email}` : ''}
                    </p>
                    {item.manager_user_name ? (
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        Phụ trách: {item.manager_user_name}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(loadingDetailId)}
                        onClick={() => void handleLoadForUpdate(item.account_id)}
                        className="widget-pressable inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`}
                        />
                        {isLoading ? 'Đang tải...' : 'Cập nhật KH này'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenChangeManager({
                            accountId: item.account_id,
                            accountCode: item.account_code,
                            accountName: item.account_name,
                            currentManagerId: null,
                            currentManagerName: item.manager_user_name ?? null,
                          })
                        }
                        className="widget-pressable inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        Đổi PT
                      </button>
                      {profileUrl ? (
                        <a
                          href={profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="widget-pressable inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Mở Getfly
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                );
              })}

              {totalPages > 1 ? (
                <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                  <span>
                    Trang {searchPage} / {totalPages} (tối đa{' '}
                    {SEARCH_PAGE_LIMIT}/trang)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={searchPage <= 1 || searchingDuplicates}
                      onClick={() =>
                        handleRunSearch(searchTerm, searchPage - 1)
                      }
                      className="widget-pressable rounded-md border border-slate-200 p-1 hover:bg-slate-100 disabled:opacity-40"
                      aria-label="Trang trước"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={searchPage >= totalPages || searchingDuplicates}
                      onClick={() =>
                        handleRunSearch(searchTerm, searchPage + 1)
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
          ) : null}

          {duplicateMatches.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setDuplicateDismissed(true);
                setActiveModal(null);
              }}
              className="widget-pressable w-full rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Bỏ qua cảnh báo trùng &amp; tạo mới
            </button>
          ) : null}
        </div>
      </WidgetModal>

      {/* Modal 2: Campaign Picker (GET /api/v3/campaigns, limit 8 < 10) */}
      <WidgetModal
        open={activeModal === 'campaign'}
        title="Chọn chiến dịch Getfly"
        onClose={() => setActiveModal(null)}
      >
        {activeModal === 'campaign' ? (
          <CampaignPickerSection
            selectedCampaign={selectedCampaign}
            getflyConfigured={getflyConfigured}
            onSelect={(campaign) => {
              setSelectedCampaign(campaign);
              setActiveModal(null);
            }}
            onClear={() => {
              setSelectedCampaign(null);
            }}
          />
        ) : null}
      </WidgetModal>

      {/* Modal 3: Change Account Manager (POST /api/v3/account/{ID}/manager) */}
      <WidgetModal
        open={activeModal === 'manager' && Boolean(managerTarget)}
        title="Đổi người phụ trách"
        onClose={() => setActiveModal(null)}
      >
        {activeModal === 'manager' && managerTarget ? (
          <ChangeManagerSection
            target={managerTarget}
            getflyConfigured={getflyConfigured}
            isSubmitting={changeManagerMutation.isPending}
            mutationError={managerError}
            onAssign={(user) => void handleAssignManager(user)}
          />
        ) : null}
      </WidgetModal>

      {/* Modal 4: Details, Location, Industry, Account Types & UTM */}
      <WidgetModal
        open={activeModal === 'details'}
        title="Chi tiết, Vị trí & Nguồn khách"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-3">
          {metadata.warnings.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs leading-snug text-amber-900">
              {metadata.warnings.join(' | ')}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Giới tính
              </label>
              <WidgetSelect
                value={form.gender}
                label="Giới tính"
                placeholder="-- Chọn --"
                options={GENDER_OPTIONS}
                onChange={(nextGender) =>
                  setForm((prev) => ({
                    ...prev,
                    gender: nextGender as '' | '1' | '2',
                  }))
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Ngày sinh
              </label>
              <input
                type="date"
                value={form.birthday}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, birthday: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Địa chỉ chi tiết
            </label>
            <input
              type="text"
              value={form.billing_address_street}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  billing_address_street: e.target.value,
                }))
              }
              placeholder="Số nhà, đường, phường/xã..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
            />
          </div>

          {activeModal === 'details' ? (
            <LocationCascader
              countries={metadata.countries}
              countryId={form.country_id}
              provinceId={form.province_id}
              districtId={form.district_id}
              requiredCountry={isCreateMode}
              highlightMissingCountry={isCreateMode && submitAttempted}
              onChange={(loc) => setForm((prev) => ({ ...prev, ...loc }))}
            />
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nguồn khách hàng (Getfly){' '}
              {isCreateMode ? <span className="text-red-500">*</span> : null}
            </label>
            <WidgetSelect
              value={form.account_source}
              label="Nguồn khách hàng"
              placeholder="-- Chọn nguồn --"
              required={isCreateMode}
              invalid={
                isCreateMode && submitAttempted && !form.account_source.trim()
              }
              options={metadata.sources.map((item) => ({
                value: item.source_id,
                label: item.source_name,
              }))}
              onChange={(nextSource) =>
                setForm((prev) => ({ ...prev, account_source: nextSource }))
              }
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Ngành kinh doanh
            </label>
            <WidgetSelect
              value={form.industry}
              label="Ngành kinh doanh"
              placeholder="-- Chọn ngành --"
              options={metadata.industries.map((item) => ({
                value: item.industry_id,
                label: item.industry_name,
              }))}
              onChange={(nextIndustry) =>
                setForm((prev) => ({ ...prev, industry: nextIndustry }))
              }
            />
          </div>

          {metadata.types.length > 0 ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Nhóm khách hàng
              </label>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                {metadata.types.map((item) => {
                  const selected = form.account_types.includes(
                    item.account_type_id
                  );
                  return (
                    <button
                      key={item.account_type_id}
                      type="button"
                      onClick={() => toggleAccountType(item.account_type_id)}
                      className={`widget-pressable rounded-full border px-2.5 py-1 text-xs ${
                        selected
                          ? 'border-orange-500 bg-orange-600 font-medium text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {item.account_type_name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                utm_source
              </label>
              <input
                type="text"
                value={form.utm_source}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, utm_source: e.target.value }))
                }
                placeholder="Facebook / Zalo..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                utm_campaign
              </label>
              <input
                type="text"
                value={form.utm_campaign}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, utm_campaign: e.target.value }))
                }
                placeholder="Ad ID / tên Page"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </WidgetModal>

      {/* Modal 3: Contacts */}
      <WidgetModal
        open={activeModal === 'contacts'}
        title={`Người liên hệ (${form.contacts.length})`}
        onClose={() => setActiveModal(null)}
      >
        {activeModal === 'contacts' ? (
          <ContactsSection
            contacts={form.contacts}
            isUpdateMode={Boolean(editingAccountId)}
            contactsDirty={contactsDirty}
            onChange={handleContactsChange}
          />
        ) : null}
      </WidgetModal>

      {/* Modal 4: Custom Fields */}
      <WidgetModal
        open={activeModal === 'custom_fields'}
        title={`Trường tùy chỉnh (${metadata.customFields.length})`}
        onClose={() => setActiveModal(null)}
      >
        {activeModal === 'custom_fields' ? (
          <DynamicCustomFields
            definitions={metadata.customFields}
            values={form.custom_fields}
            requireFields={isCreateMode}
            highlightMissing={isCreateMode && submitAttempted}
            onChange={handleCustomFieldChange}
          />
        ) : null}
      </WidgetModal>

      {/* Modal 5: Debug Payload Inspector */}
      <WidgetModal
        open={activeModal === 'debug'}
        title="Debug Inspector"
        onClose={() => setActiveModal(null)}
      >
        {activeModal === 'debug' ? (
          <DebugInspector
            events={debugEvents}
            customerInfo={customerInfo}
            defaultOpen
          />
        ) : null}
      </WidgetModal>
    </div>
  );
}
