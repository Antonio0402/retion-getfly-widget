import type { WidgetFormState } from '@/types/retion';

export type RequiredFieldSection = 'main' | 'details' | 'custom_fields';

export interface RequiredCustomFieldMeta {
  field_name: string;
  label: string;
}

export interface MissingRequiredField {
  key: string;
  label: string;
  section: RequiredFieldSection;
}

/**
 * Custom fields marked as mandatory (`Bắt buộc = Có`) in Getfly CRM.
 * Core mandatory fields (`account_name`, `phone_office`, `country_id`,
 * `account_source`, and hardcoded `relation_id = '1'`) are checked separately.
 */
export const REQUIRED_CUSTOM_FIELDS: readonly RequiredCustomFieldMeta[] = [
  { field_name: 'ngay_cham_soc_kh', label: 'Ngày gọi khách' },
  {
    field_name: 'hinh_thuc_thu_thap_database',
    label: 'Hình thức thu thập SĐT',
  },
  { field_name: 'phan_loai_khach_hang_tinh_xa', label: 'Mức độ đến JW' },
  { field_name: 'khoa_tu_van', label: 'Khoa tư vấn' },
  { field_name: 'dich_vu_quan_tam', label: 'Dịch vụ quan tâm' },
  { field_name: 'phan_loai_khach_hang', label: 'Phân loại khách hàng' },
];

export const REQUIRED_CUSTOM_FIELD_SET: ReadonlySet<string> = new Set(
  REQUIRED_CUSTOM_FIELDS.map((field) => field.field_name)
);

/**
 * Returns true when a Getfly custom field name is required on account creation.
 */
export function isRequiredCustomField(fieldName: string): boolean {
  return REQUIRED_CUSTOM_FIELD_SET.has(fieldName.trim().toLowerCase());
}

/**
 * Returns true when a UI custom field value is considered empty/missing.
 */
export function isCustomFieldValueEmpty(
  value: string | boolean | undefined
): boolean {
  if (typeof value === 'boolean') {
    return !value;
  }
  return typeof value !== 'string' || value.trim().length === 0;
}

/**
 * Lists all mandatory Getfly fields that are still empty when creating a new customer.
 * Note: `relation_id` is excluded because the widget always sends `'1'`.
 */
export function getMissingRequiredFields(
  form: Pick<
    WidgetFormState,
    | 'account_name'
    | 'phone_office'
    | 'country_id'
    | 'account_source'
    | 'custom_fields'
  >
): MissingRequiredField[] {
  const missing: MissingRequiredField[] = [];

  if (!form.account_name.trim()) {
    missing.push({
      key: 'account_name',
      label: 'Tên khách hàng',
      section: 'main',
    });
  }

  if (!form.phone_office.trim()) {
    missing.push({
      key: 'phone_office',
      label: 'Điện thoại',
      section: 'main',
    });
  }

  if (!form.country_id.trim()) {
    missing.push({
      key: 'country_id',
      label: 'Quốc gia',
      section: 'details',
    });
  }

  if (!form.account_source.trim()) {
    missing.push({
      key: 'account_source',
      label: 'Nguồn Database',
      section: 'details',
    });
  }

  for (const field of REQUIRED_CUSTOM_FIELDS) {
    if (isCustomFieldValueEmpty(form.custom_fields[field.field_name])) {
      missing.push({
        key: field.field_name,
        label: field.label,
        section: 'custom_fields',
      });
    }
  }

  return missing;
}
