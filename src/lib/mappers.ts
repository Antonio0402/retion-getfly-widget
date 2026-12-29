import type {
  GetflyAccountDetail,
  GetflyContactInput,
  GetflyCreatePayload,
  GetflyCustomField,
  GetflyCustomFieldOption,
  GetflyCustomFieldValue,
  GetflyUpdatePayload,
} from '@/types/getfly';
import type {
  RetionCustomerInfo,
  WidgetContactRow,
  WidgetFormState,
} from '@/types/retion';

/**
 * Returns an empty WidgetFormState with default values for manual input.
 */
export function createEmptyFormState(): WidgetFormState {
  return {
    account_name: '',
    phone_office: '',
    email: '',
    gender: '',
    billing_address_street: '',
    birthday: '',
    account_types: [],
    industry: '',
    country_id: '',
    province_id: '',
    district_id: '',
    utm_source: '',
    utm_campaign: '',
    contacts: [],
    custom_fields: {},
  };
}

/**
 * Formats Retion platform_type and optional page_name into a readable UTM source label.
 */
export function formatRetionUtmSource(
  platformType?: string,
  pageName?: string
): string {
  const normalized = (platformType ?? '').trim().toUpperCase();
  const channelLabelMap: Record<string, string> = {
    FB_MESS: 'Facebook Messenger',
    FACEBOOK: 'Facebook',
    ZALO_PERSONAL: 'Zalo Cá nhân',
    ZALO_OA: 'Zalo OA',
    TIKTOK: 'TikTok',
    WEBSITE: 'Website',
    INSTAGRAM: 'Instagram',
  };

  const channelLabel =
    channelLabelMap[normalized] ?? (platformType?.trim() || 'Retion');

  if (pageName && pageName.trim().length > 0) {
    return `${channelLabel} - ${pageName.trim()}`;
  }
  return channelLabel;
}

/**
 * Extracts ONLY basic account + referrer fields from Retion CustomerInfo.
 * Address, location IDs, account_type, industry, contacts, and custom_fields
 * intentionally remain blank for manual selection by staff.
 */
export function extractPrefillFromRetion(
  info: RetionCustomerInfo
): WidgetFormState {
  const base = createEmptyFormState();
  const profile = info.public_profile ?? {};
  const contact = info.conversation_contact ?? {};
  const message = info.conversation_message ?? {};

  const utmCampaign =
    profile.last_ad_id?.trim() || profile.page_name?.trim() || '';

  return {
    ...base,
    account_name: profile.client_name?.trim() ?? '',
    phone_office: contact.client_phone?.trim() ?? '',
    email: contact.client_email?.trim() ?? '',
    utm_source: formatRetionUtmSource(
      message.platform_type,
      profile.page_name
    ),
    utm_campaign: utmCampaign,
  };
}

/**
 * Converts YYYY-MM-DD (HTML date input) to DD/MM/YYYY expected by Getfly v4.0.
 * Passes through strings already formatted as DD/MM/YYYY.
 */
export function formatBirthdayToGetfly(isoDate: string): string {
  const trimmed = isoDate.trim();
  if (!trimmed) {
    return '';
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day}/${month}/${year}`;
  }

  const getflyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (getflyMatch) {
    return trimmed;
  }

  return trimmed;
}

/**
 * Converts Getfly birthday strings ("YYYY-MM-DD", "DD/MM/YYYY", or "0000-00-00")
 * into HTML date input format "YYYY-MM-DD" (or "" when invalid/empty).
 */
export function parseBirthdayFromGetfly(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed === '0000-00-00' || trimmed === '00/00/0000') {
    return '';
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return `${year}-${month}-${day}`;
  }

  return '';
}

/**
 * Converts HTML datetime-local ("YYYY-MM-DDTHH:mm") to Getfly format ("DD/MM/YYYY HH:mm").
 * Passes through strings already formatted as "DD/MM/YYYY HH:mm(:ss)?".
 */
export function formatDateTimeToGetfly(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?$/.exec(
    trimmed
  );
  if (isoMatch) {
    const [, year, month, day, hour, minute] = isoMatch;
    return `${day}/${month}/${year} ${hour}:${minute}`;
  }

  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})(?::\d{2})?$/.exec(
    trimmed
  );
  if (dmyMatch) {
    const [, day, month, year, hour, minute] = dmyMatch;
    return `${day}/${month}/${year} ${hour}:${minute}`;
  }

  return trimmed;
}

/**
 * Converts Getfly datetime strings into HTML datetime-local format ("YYYY-MM-DDTHH:mm"),
 * returning "" for empty or zeroed sentinel values.
 */
export function parseDateTimeFromGetfly(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (
    !trimmed ||
    trimmed === '0000-00-00' ||
    trimmed === '0000-00-00 00:00:00' ||
    trimmed === '00/00/0000'
  ) {
    return '';
  }

  const isoDateTimeMatch =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?/.exec(trimmed);
  if (isoDateTimeMatch) {
    const [, year, month, day, hour, minute] = isoDateTimeMatch;
    return `${year}-${month}-${day}T${hour}:${minute}`;
  }

  const dmyDateTimeMatch =
    /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})(?::\d{2})?/.exec(trimmed);
  if (dmyDateTimeMatch) {
    const [, day, month, year, hour, minute] = dmyDateTimeMatch;
    return `${year}-${month}-${day}T${hour}:${minute}`;
  }

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateMatch) {
    return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}T00:00`;
  }

  const dmyDateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (dmyDateMatch) {
    const [, day, month, year] = dmyDateMatch;
    return `${year}-${month}-${day}T00:00`;
  }

  return '';
}

export type CustomFieldControlType =
  | 'select'
  | 'datetime-local'
  | 'textarea'
  | 'checkbox'
  | 'url'
  | 'text';

const MO_TA_NHU_CAU_HINT = '(Trực chat tóm tắt nhu cầu kèm link chat)';

/**
 * Maps a Getfly `field_htmltype` string to the matching HTML control type,
 * with field-specific overrides for multi-line fields like `mo_ta_nhu_cau`.
 */
export function resolveCustomFieldControlType(
  htmlType?: string,
  fieldName?: string
): CustomFieldControlType {
  const normalizedName = (fieldName ?? '').trim().toLowerCase();
  if (normalizedName === 'mo_ta_nhu_cau') {
    return 'textarea';
  }
  if (normalizedName === 'ngay_phau_thuat') {
    return 'datetime-local';
  }

  switch ((htmlType ?? '').trim().toLowerCase()) {
    case 'select':
      return 'select';
    case 'datetime':
      return 'datetime-local';
    case 'textarea':
      return 'textarea';
    case 'checkbox':
      return 'checkbox';
    case 'href':
      return 'url';
    case 'textinput':
    case 'input':
    default:
      return 'text';
  }
}

/**
 * Resolves the display label for a Getfly custom field, appending staff guidance
 * to `mo_ta_nhu_cau` ("Mô tả nhu cầu").
 */
export function resolveCustomFieldLabel(
  field: Pick<GetflyCustomField, 'field_name' | 'field_description'>
): string {
  const base = (field.field_description || field.field_name).trim();
  const isNeedDescription =
    field.field_name.trim().toLowerCase() === 'mo_ta_nhu_cau' ||
    base.toLowerCase() === 'mô tả nhu cầu';

  if (isNeedDescription && !base.includes(MO_TA_NHU_CAU_HINT)) {
    return `${base} ${MO_TA_NHU_CAU_HINT}`;
  }

  return base;
}

/**
 * Normalizes a Getfly custom field select option into { id, label }.
 */
export function resolveCustomFieldOption(option: GetflyCustomFieldOption): {
  id: string;
  label: string;
} {
  const rawId =
    option.list_option_id ?? option.option_id ?? option.value ?? '';
  const rawLabel =
    option.list_value ??
    option.name ??
    option.label ??
    option.title ??
    String(rawId);
  return {
    id: String(rawId),
    label: String(rawLabel).trim(),
  };
}

/**
 * Returns active custom field options (invalid !== "1"), preserving `selectedId`
 * so historical values remain visible when editing an existing account.
 */
export function getActiveCustomFieldOptions(
  options: GetflyCustomFieldOption[] = [],
  selectedId?: string
): Array<{ id: string; label: string }> {
  const result: Array<{ id: string; label: string }> = [];

  for (const option of options) {
    const resolved = resolveCustomFieldOption(option);
    const isInvalid = String(option.invalid ?? '0').trim() === '1';
    if (isInvalid && resolved.id !== selectedId) {
      continue;
    }
    result.push(resolved);
  }

  return result;
}

function serializeContacts(contacts: WidgetContactRow[]): GetflyContactInput[] {
  return contacts
    .filter((row) => row.first_name.trim().length > 0)
    .map((row) => {
      const item: GetflyContactInput = {
        first_name: row.first_name.trim(),
      };
      if (row.contact_id?.trim()) {
        item.contact_id = row.contact_id.trim();
      }
      if (row.email.trim()) {
        item.email = row.email.trim();
      }
      if (row.phone_home.trim()) {
        item.phone_home = row.phone_home.trim();
      }
      if (row.title.trim()) {
        item.title = row.title.trim();
      }
      return item;
    });
}

function serializeCustomFields(
  values: Record<string, string | boolean>,
  definitions: GetflyCustomField[]
): Record<string, GetflyCustomFieldValue> {
  const defMap = new Map(definitions.map((d) => [d.field_name, d]));
  const result: Record<string, GetflyCustomFieldValue> = {};

  for (const [key, rawValue] of Object.entries(values)) {
    const def = defMap.get(key);
    if (def?.field_htmltype === 'checkbox') {
      result[key] = rawValue === true || rawValue === '1' ? 1 : 0;
      continue;
    }

    if (typeof rawValue === 'boolean') {
      result[key] = rawValue ? 1 : 0;
      continue;
    }

    const trimmed = rawValue.trim();
    if (!trimmed) {
      continue;
    }

    if (def?.field_htmltype === 'select' && /^\d+$/.test(trimmed)) {
      result[key] = Number(trimmed);
    } else if (
      resolveCustomFieldControlType(def?.field_htmltype, def?.field_name) ===
      'datetime-local'
    ) {
      result[key] = formatDateTimeToGetfly(trimmed);
    } else {
      result[key] = trimmed;
    }
  }

  return result;
}

function parsePositiveInt(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return undefined;
  }
  const num = Number(trimmed);
  return num > 0 ? num : undefined;
}

/**
 * Builds the JSON payload for POST /api/v3/account.
 */
export function buildCreateAccountPayload(
  form: WidgetFormState,
  customFieldDefs: GetflyCustomField[] = []
): GetflyCreatePayload {
  const account: GetflyCreatePayload['account'] = {
    account_name: form.account_name.trim(),
  };

  if (form.phone_office.trim()) {
    account.phone_office = form.phone_office.trim();
  }
  if (form.email.trim()) {
    account.email = form.email.trim();
  }
  if (form.gender === '1' || form.gender === '2') {
    account.gender = Number(form.gender) as 1 | 2;
  }
  if (form.billing_address_street.trim()) {
    account.billing_address_street = form.billing_address_street.trim();
  }
  const formattedBirthday = formatBirthdayToGetfly(form.birthday);
  if (formattedBirthday) {
    account.birthday = formattedBirthday;
  }
  if (form.account_types.length > 0) {
    account.account_type = form.account_types.join(',');
  }
  const industryId = parsePositiveInt(form.industry);
  if (industryId !== undefined) {
    account.industry = industryId;
  }
  const countryId = parsePositiveInt(form.country_id);
  if (countryId !== undefined) {
    account.country_id = countryId;
  }
  const provinceId = parsePositiveInt(form.province_id);
  if (provinceId !== undefined) {
    account.province_id = provinceId;
  }
  const districtId = parsePositiveInt(form.district_id);
  if (districtId !== undefined) {
    account.district_id = districtId;
  }

  const payload: GetflyCreatePayload = { account };

  const contacts = serializeContacts(form.contacts);
  if (contacts.length > 0) {
    payload.contacts = contacts;
  }

  const utmSource = form.utm_source.trim();
  const utmCampaign = form.utm_campaign.trim();
  if (utmSource || utmCampaign) {
    payload.referrer = {
      ...(utmSource ? { utm_source: utmSource } : {}),
      ...(utmCampaign ? { utm_campaign: utmCampaign } : {}),
    };
  }

  const customFields = serializeCustomFields(
    form.custom_fields,
    customFieldDefs
  );
  if (Object.keys(customFields).length > 0) {
    payload.custom_fields = customFields;
  }

  return payload;
}

/**
 * Builds the JSON payload for PUT /api/v3/account/{id}.
 * CRITICAL: Only attaches `contacts` when `contactsDirty` is true because Getfly
 * overwrites/deletes existing contacts on PUT whenever `contacts` is included.
 */
export function buildUpdateAccountPayload(
  form: WidgetFormState,
  contactsDirty: boolean,
  customFieldDefs: GetflyCustomField[] = []
): GetflyUpdatePayload {
  const account: GetflyUpdatePayload['account'] = {
    account_name: form.account_name.trim(),
  };

  if (form.phone_office.trim()) {
    account.phone_office = form.phone_office.trim();
  }
  if (form.email.trim()) {
    account.email = form.email.trim();
  }
  if (form.gender === '1' || form.gender === '2') {
    account.gender = Number(form.gender) as 1 | 2;
  }
  if (form.billing_address_street.trim()) {
    account.billing_address_street = form.billing_address_street.trim();
  }
  const formattedBirthday = formatBirthdayToGetfly(form.birthday);
  if (formattedBirthday) {
    account.birthday = formattedBirthday;
  }
  if (form.account_types.length > 0) {
    account.account_type = form.account_types.join(',');
  }
  const industryId = parsePositiveInt(form.industry);
  if (industryId !== undefined) {
    account.industry_id = industryId;
  }
  const countryId = parsePositiveInt(form.country_id);
  if (countryId !== undefined) {
    account.country_id = countryId;
  }
  const provinceId = parsePositiveInt(form.province_id);
  if (provinceId !== undefined) {
    account.province_id = provinceId;
  }
  const districtId = parsePositiveInt(form.district_id);
  if (districtId !== undefined) {
    account.district_id = districtId;
  }

  const payload: GetflyUpdatePayload = { account };

  if (contactsDirty) {
    const contacts = serializeContacts(form.contacts);
    if (contacts.length > 0) {
      payload.contacts = contacts;
    }
  }

  const customFields = serializeCustomFields(
    form.custom_fields,
    customFieldDefs
  );
  if (Object.keys(customFields).length > 0) {
    payload.custom_fields = customFields;
  }

  return payload;
}

/**
 * Hydrates WidgetFormState from a Getfly GET /api/v3/account/{id} response.
 */
export function mapAccountDetailToForm(
  detail: GetflyAccountDetail,
  customFieldDefs: GetflyCustomField[]
): WidgetFormState {
  const info = detail.info;
  const accountTypes = (info.account_type ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id.length > 0 && id !== '0');

  const rawGender = String(info.gender ?? '').trim();
  const gender: '' | '1' | '2' =
    rawGender === '1' || rawGender === '2' ? rawGender : '';

  const customFields: Record<string, string | boolean> = {};
  for (const field of customFieldDefs) {
    const rawVal = info[field.field_name];
    const controlType = resolveCustomFieldControlType(
      field.field_htmltype,
      field.field_name
    );
    if (controlType === 'checkbox') {
      customFields[field.field_name] =
        rawVal === true || rawVal === 1 || rawVal === '1';
    } else if (controlType === 'datetime-local') {
      customFields[field.field_name] = parseDateTimeFromGetfly(
        rawVal !== null && rawVal !== undefined ? String(rawVal) : ''
      );
    } else if (rawVal !== null && rawVal !== undefined) {
      customFields[field.field_name] = String(rawVal);
    } else {
      customFields[field.field_name] = '';
    }
  }

  const contacts: WidgetContactRow[] = (detail.contacts ?? []).map(
    (contact, index) => ({
      local_id: `existing-${contact.contact_id || index}`,
      contact_id: contact.contact_id,
      first_name: contact.first_name ?? '',
      email: contact.email ?? '',
      phone_home: contact.phone_mobile ?? '',
      title: contact.title ?? '',
    })
  );

  const normalizeId = (val: unknown): string => {
    const str = String(val ?? '').trim();
    return str === '0' ? '' : str;
  };

  return {
    account_name: info.account_name ?? '',
    phone_office: info.phone ?? '',
    email: info.email ?? '',
    gender,
    billing_address_street: info.address ?? '',
    birthday: parseBirthdayFromGetfly(info.birthday),
    account_types: accountTypes,
    industry: normalizeId(info.industry_id),
    country_id: normalizeId(info.country_id),
    province_id: normalizeId(info.province_id),
    district_id: normalizeId(info.district_id),
    utm_source: '',
    utm_campaign: '',
    contacts,
    custom_fields: customFields,
  };
}
