'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  UserPlus,
  Save,
  RotateCcw,
  MessageSquare,
} from 'lucide-react';
import {
  buildCreateAccountPayload,
  buildUpdateAccountPayload,
  createEmptyFormState,
  extractPrefillFromRetion,
  mapAccountDetailToForm,
} from '@/lib/mappers';
import { MOCK_CONVERSATIONS } from '@/lib/mock-data';
import type {
  GetflyAccountDetail,
  GetflyAccountListItem,
  GetflyMetadataBundle,
} from '@/types/getfly';
import type { WidgetContactRow, WidgetFormState } from '@/types/retion';
import { ContactsSection } from './ContactsSection';
import { DebugInspector } from './DebugInspector';
import { DuplicateBanner } from './DuplicateBanner';
import { DynamicCustomFields } from './DynamicCustomFields';
import { LocationCascader } from './LocationCascader';
import { useRetionContext } from './useRetionContext';

const EMPTY_METADATA: GetflyMetadataBundle = {
  types: [],
  industries: [],
  sources: [],
  relations: [],
  customFields: [],
  countries: [],
  warnings: [],
};

export function CustomerForm() {
  const {
    customerInfo,
    sourceMode,
    selectedMockId,
    selectMockConversation,
    clearContext,
    resolvingToken,
    tokenWarning,
    debugEvents,
    pushDebugEvent,
    mockModeEnabled,
  } = useRetionContext();

  const [getflyConfigured, setGetflyConfigured] = useState<boolean | null>(null);
  const [getflyBaseUrl, setGetflyBaseUrl] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<GetflyMetadataBundle>(EMPTY_METADATA);
  const [loadingMetadata, setLoadingMetadata] = useState(true);

  const [form, setForm] = useState<WidgetFormState>(createEmptyFormState);
  const [contactsDirty, setContactsDirty] = useState(false);

  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editingAccountCode, setEditingAccountCode] = useState<string | null>(
    null
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [searchingDuplicates, setSearchingDuplicates] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<
    GetflyAccountListItem[]
  >([]);
  const [duplicateDismissed, setDuplicateDismissed] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialConfig() {
      try {
        const healthRes = await fetch('/api/health');
        const healthJson = (await healthRes.json()) as {
          ok: boolean;
          getflyConfigured: boolean;
          getflyBaseUrl: string | null;
        };

        if (cancelled) return;
        setGetflyConfigured(healthJson.getflyConfigured);
        setGetflyBaseUrl(healthJson.getflyBaseUrl);

        if (!healthJson.getflyConfigured) {
          setLoadingMetadata(false);
          return;
        }

        const metaRes = await fetch('/api/getfly/metadata');
        const metaJson = (await metaRes.json()) as {
          ok: boolean;
          data?: GetflyMetadataBundle;
        };

        if (!cancelled && metaJson.ok && metaJson.data) {
          setMetadata(metaJson.data);
        }
      } catch {
        if (!cancelled) {
          setGetflyConfigured(false);
        }
      } finally {
        if (!cancelled) {
          setLoadingMetadata(false);
        }
      }
    }

    void loadInitialConfig();
    return () => {
      cancelled = true;
    };
  }, []);

  const runDuplicateSearch = useCallback(
    async (query: string) => {
      const clean = query.trim();
      if (!clean || getflyConfigured === false) {
        setDuplicateMatches([]);
        return;
      }

      setSearchingDuplicates(true);
      try {
        const res = await fetch(
          `/api/getfly/accounts/search?q=${encodeURIComponent(clean)}`
        );
        const json = (await res.json()) as {
          ok: boolean;
          data?: { records: GetflyAccountListItem[] };
        };
        pushDebugEvent('getfly_api', `Tìm trùng "${clean}"`, json);

        if (json.ok && json.data?.records) {
          setDuplicateMatches(json.data.records);
          setDuplicateDismissed(false);
        } else {
          setDuplicateMatches([]);
        }
      } catch {
        setDuplicateMatches([]);
      } finally {
        setSearchingDuplicates(false);
      }
    },
    [getflyConfigured, pushDebugEvent]
  );

  useEffect(() => {
    if (!customerInfo) {
      return;
    }

    const prefilled = extractPrefillFromRetion(customerInfo);
    setForm(prefilled);
    setContactsDirty(false);
    setEditingAccountId(null);
    setEditingAccountCode(null);
    setSubmitSuccess(null);
    setSubmitError(null);
    setDuplicateDismissed(false);

    const autoQuery =
      prefilled.phone_office.trim() || prefilled.email.trim() || '';
    setSearchTerm(autoQuery);

    if (autoQuery && getflyConfigured) {
      void runDuplicateSearch(autoQuery);
    } else {
      setDuplicateMatches([]);
    }
  }, [customerInfo, getflyConfigured, runDuplicateSearch]);

  const handleLoadForUpdate = async (accountId: string) => {
    setLoadingDetailId(accountId);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const fieldNames = metadata.customFields
        .map((f) => f.field_name)
        .filter(Boolean);
      const query =
        fieldNames.length > 0
          ? `?custom_field_list=${encodeURIComponent(fieldNames.join(','))}`
          : '';
      const res = await fetch(
        `/api/getfly/accounts/${encodeURIComponent(accountId)}${query}`
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: GetflyAccountDetail;
        error?: string;
      };

      pushDebugEvent('getfly_api', `Tải chi tiết KH #${accountId}`, json);

      if (!res.ok || !json.ok || !json.data) {
        setSubmitError(json.error ?? 'Không tải được chi tiết khách hàng.');
        return;
      }

      const hydrated = mapAccountDetailToForm(json.data, metadata.customFields);
      setForm(hydrated);
      setContactsDirty(false);
      setEditingAccountId(json.data.info.account_id);
      setEditingAccountCode(json.data.info.account_code);
      setDuplicateDismissed(true);
    } catch {
      setSubmitError('Lỗi kết nối khi tải thông tin khách hàng.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleSwitchBackToCreate = () => {
    setEditingAccountId(null);
    setEditingAccountCode(null);
    setContactsDirty(false);
    setSubmitSuccess(null);
    setSubmitError(null);
    if (customerInfo) {
      setForm(extractPrefillFromRetion(customerInfo));
    } else {
      setForm(createEmptyFormState());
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

    if (!form.account_name.trim()) {
      setSubmitError('Vui lòng nhập Tên khách hàng (bắt buộc).');
      return;
    }

    setSubmitting(true);
    try {
      const isUpdate = Boolean(editingAccountId);
      const endpoint = isUpdate
        ? `/api/getfly/accounts/${encodeURIComponent(editingAccountId!)}`
        : '/api/getfly/accounts';
      const method = isUpdate ? 'PUT' : 'POST';
      const payload = isUpdate
        ? buildUpdateAccountPayload(form, contactsDirty, metadata.customFields)
        : buildCreateAccountPayload(form, metadata.customFields);

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: unknown;
        error?: string;
      };

      pushDebugEvent(
        'getfly_api',
        `${method} ${endpoint}`,
        { request: payload, response: json }
      );

      if (!res.ok || !json.ok) {
        setSubmitError(json.error ?? 'Gửi dữ liệu sang Getfly thất bại.');
        return;
      }

      setSubmitSuccess(
        isUpdate
          ? `Đã cập nhật khách hàng ${editingAccountCode ?? `#${editingAccountId}`} trên Getfly CRM.`
          : `Đã tạo khách hàng "${form.account_name.trim()}" trên Getfly CRM thành công!`
      );
      if (isUpdate) {
        setContactsDirty(false);
      }
    } catch {
      setSubmitError('Lỗi kết nối khi gửi dữ liệu lên Getfly CRM.');
    } finally {
      setSubmitting(false);
    }
  };

  const channelBadge =
    customerInfo?.conversation_message?.platform_type ||
    (sourceMode === 'manual' ? 'NHẬP TAY' : 'RETION');

  return (
    <div className="mx-auto max-w-md space-y-3 p-3">
      {/* Compact Header */}
      <header className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-sm font-bold text-slate-900">
              Getfly CRM v4.0
            </h1>
            <p className="text-[11px] text-slate-500">
              {customerInfo?.public_profile?.page_name
                ? `${channelBadge} · ${customerInfo.public_profile.page_name}`
                : 'Đồng bộ hội thoại sang Getfly'}
            </p>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              editingAccountId
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {editingAccountId
              ? `Cập nhật ${editingAccountCode ?? ''}`
              : 'Tạo mới KH'}
          </span>
        </div>

        {/* Mock Mode Switcher for local testing without Retion */}
        {mockModeEnabled && (
          <div className="mt-2.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                <MessageSquare className="h-3 w-3 text-orange-600" />
                Mock Hội Thoại ({sourceMode})
              </span>
              {customerInfo && (
                <button
                  type="button"
                  onClick={clearContext}
                  className="text-[10px] font-medium text-slate-500 underline hover:text-slate-800"
                >
                  Xóa trắng form
                </button>
              )}
            </div>
            <select
              value={selectedMockId}
              onChange={(e) => selectMockConversation(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-800 focus:border-orange-500 focus:outline-none"
            >
              <option value="">-- Chọn hội thoại mẫu để test --</option>
              {MOCK_CONVERSATIONS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {/* Server Config / Token Status Notices */}
      {getflyConfigured === false && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Chưa cấu hình Getfly CRM</p>
            <p className="mt-0.5 text-[11px]">
              Thêm <code>GETFLY_BASE_URL</code> và <code>GETFLY_API_KEY</code>{' '}
              vào file <code>.env.local</code> để kích hoạt tìm kiếm &amp; lưu dữ liệu.
            </p>
          </div>
        </div>
      )}

      {resolvingToken && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-900">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Đang đọc dữ liệu phiên chat từ Retion...
        </div>
      )}

      {tokenWarning && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
          {tokenWarning}
        </div>
      )}

      {metadata.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
          Một số danh mục Getfly chưa tải được: {metadata.warnings.join(' | ')}
        </div>
      )}

      {/* Duplicate Search Bar */}
      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Check trùng theo SĐT / Email / Tên..."
          className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
        />
        <button
          type="button"
          disabled={!searchTerm.trim() || searchingDuplicates || !getflyConfigured}
          onClick={() => void runDuplicateSearch(searchTerm)}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-50"
        >
          {searchingDuplicates ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          Kiểm tra
        </button>
      </div>

      {/* Duplicate Matches Banner */}
      {!duplicateDismissed && !editingAccountId && (
        <DuplicateBanner
          matches={duplicateMatches}
          getflyBaseUrl={getflyBaseUrl}
          loadingDetailId={loadingDetailId}
          onSelectForUpdate={(id) => void handleLoadForUpdate(id)}
          onDismiss={() => setDuplicateDismissed(true)}
        />
      )}

      {/* Active Update Mode Banner */}
      {editingAccountId && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <span>
            Đang sửa hồ sơ{' '}
            <strong className="font-mono">{editingAccountCode ?? editingAccountId}</strong>
          </span>
          <button
            type="button"
            onClick={handleSwitchBackToCreate}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
          >
            <RotateCcw className="h-3 w-3" />
            Tạo mới
          </button>
        </div>
      )}

      {/* Main Getfly v4.0 Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        {/* 1. Core Account Info */}
        <section className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-800">
              Thông tin khách hàng
            </h2>
            {loadingMetadata && (
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                <Loader2 className="h-3 w-3 animate-spin" />
                Đang tải danh mục
              </span>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-700">
              Tên khách hàng <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.account_name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, account_name: e.target.value }))
              }
              placeholder="Nhập họ tên hoặc tên doanh nghiệp"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Số điện thoại
              </label>
              <input
                type="tel"
                value={form.phone_office}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone_office: e.target.value }))
                }
                placeholder="09xxxxxxxx"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="khachhang@example.com"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Giới tính
              </label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    gender: e.target.value as '' | '1' | '2',
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
              >
                <option value="">-- Chọn --</option>
                <option value="1">Nữ</option>
                <option value="2">Nam</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Ngày sinh
              </label>
              <input
                type="date"
                value={form.birthday}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, birthday: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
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
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
            />
          </div>

          <LocationCascader
            countries={metadata.countries}
            countryId={form.country_id}
            provinceId={form.province_id}
            districtId={form.district_id}
            onChange={(loc) => setForm((prev) => ({ ...prev, ...loc }))}
          />

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Ngành kinh doanh
            </label>
            <select
              value={form.industry}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, industry: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
            >
              <option value="">-- Chọn ngành --</option>
              {metadata.industries.map((item) => (
                <option key={item.industry_id} value={item.industry_id}>
                  {item.industry_name}
                </option>
              ))}
            </select>
          </div>

          {metadata.types.length > 0 && (
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Nhóm khách hàng
              </label>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-2">
                {metadata.types.map((item) => {
                  const selected = form.account_types.includes(
                    item.account_type_id
                  );
                  return (
                    <button
                      key={item.account_type_id}
                      type="button"
                      onClick={() => toggleAccountType(item.account_type_id)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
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
          )}
        </section>

        {/* 2. Referrer / UTM (Prefilled from Retion) */}
        <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="text-xs font-semibold text-slate-800">
            Nguồn khách hàng (Referrer)
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                utm_source
              </label>
              <input
                type="text"
                value={form.utm_source}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, utm_source: e.target.value }))
                }
                placeholder="Facebook / Zalo / TikTok..."
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                utm_campaign
              </label>
              <input
                type="text"
                value={form.utm_campaign}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, utm_campaign: e.target.value }))
                }
                placeholder="Ad ID hoặc tên Page..."
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 3. Dynamic Contacts */}
        <ContactsSection
          contacts={form.contacts}
          isUpdateMode={Boolean(editingAccountId)}
          contactsDirty={contactsDirty}
          onChange={handleContactsChange}
        />

        {/* 4. Dynamic Custom Fields */}
        <DynamicCustomFields
          definitions={metadata.customFields}
          values={form.custom_fields}
          onChange={handleCustomFieldChange}
        />

        {/* Feedback Banners */}
        {submitError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{submitError}</span>
          </div>
        )}

        {submitSuccess && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{submitSuccess}</span>
          </div>
        )}

        {/* Submit Action */}
        <button
          type="submit"
          disabled={submitting || getflyConfigured === false}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : editingAccountId ? (
            <Save className="h-4 w-4" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          {editingAccountId
            ? 'Lưu cập nhật lên Getfly CRM'
            : 'Tạo khách hàng mới trên Getfly CRM'}
        </button>
      </form>

      {/* Collapsible Debug Inspector */}
      <DebugInspector events={debugEvents} customerInfo={customerInfo} />
    </div>
  );
}
