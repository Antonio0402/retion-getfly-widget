import { describe, expect, it } from 'vitest';
import { createEmptyFormState } from '@/lib/mappers';
import {
  REQUIRED_CUSTOM_FIELDS,
  getMissingRequiredFields,
  isCustomFieldValueEmpty,
  isRequiredCustomField,
} from '@/lib/required-fields';
import { createAccountSchema, updateAccountSchema } from '@/lib/validation';

function buildValidCreatePayload() {
  return {
    account: {
      account_name: 'Nguyễn Văn A',
      phone_office: '0901234567',
      country_id: 241,
      account_source: 5,
      relation_id: '1' as const,
    },
    custom_fields: {
      ngay_cham_soc_kh: '30/12/2026 09:30',
      hinh_thuc_thu_thap_database: 294,
      phan_loai_khach_hang_tinh_xa: 218,
      khoa_tu_van: 190,
      dich_vu_quan_tam: 1,
      phan_loai_khach_hang: 96,
    },
  };
}

describe('required-fields helpers', () => {
  it('matches all 6 mandatory custom field names case-insensitively', () => {
    expect(REQUIRED_CUSTOM_FIELDS).toHaveLength(6);
    expect(isRequiredCustomField('ngay_cham_soc_kh')).toBe(true);
    expect(isRequiredCustomField(' KHOA_TU_VAN ')).toBe(true);
    expect(isRequiredCustomField('mo_ta_nhu_cau')).toBe(false);
    expect(isRequiredCustomField('ngay_phau_thuat')).toBe(false);
  });

  it('treats empty strings, whitespace, undefined, and false as empty', () => {
    expect(isCustomFieldValueEmpty(undefined)).toBe(true);
    expect(isCustomFieldValueEmpty('')).toBe(true);
    expect(isCustomFieldValueEmpty('   ')).toBe(true);
    expect(isCustomFieldValueEmpty(false)).toBe(true);
    expect(isCustomFieldValueEmpty(true)).toBe(false);
    expect(isCustomFieldValueEmpty('190')).toBe(false);
  });

  it('reports all 10 user-supplied mandatory fields on an empty form', () => {
    const empty = createEmptyFormState();
    const missing = getMissingRequiredFields(empty);

    expect(missing.map((item) => item.key)).toEqual([
      'account_name',
      'phone_office',
      'country_id',
      'account_source',
      'ngay_cham_soc_kh',
      'hinh_thuc_thu_thap_database',
      'phan_loai_khach_hang_tinh_xa',
      'khoa_tu_van',
      'dich_vu_quan_tam',
      'phan_loai_khach_hang',
    ]);
  });

  it('returns empty array once all mandatory fields have non-whitespace values', () => {
    const form = createEmptyFormState();
    form.account_name = 'Nguyễn Văn A';
    form.phone_office = '0901234567';
    form.country_id = '241';
    form.account_source = '5';
    form.custom_fields = {
      ngay_cham_soc_kh: '2026-12-30T09:30',
      hinh_thuc_thu_thap_database: '294',
      phan_loai_khach_hang_tinh_xa: '218',
      khoa_tu_van: '190',
      dich_vu_quan_tam: '1',
      phan_loai_khach_hang: '96',
    };

    expect(getMissingRequiredFields(form)).toEqual([]);
  });

  it('rejects whitespace-only values', () => {
    const form = createEmptyFormState();
    form.account_name = '   ';
    form.phone_office = '   ';
    form.country_id = ' ';
    form.account_source = ' ';
    form.custom_fields = {
      ngay_cham_soc_kh: '   ',
      hinh_thuc_thu_thap_database: '294',
      phan_loai_khach_hang_tinh_xa: '218',
      khoa_tu_van: '190',
      dich_vu_quan_tam: '1',
      phan_loai_khach_hang: '96',
    };

    expect(getMissingRequiredFields(form).map((item) => item.key)).toEqual([
      'account_name',
      'phone_office',
      'country_id',
      'account_source',
      'ngay_cham_soc_kh',
    ]);
  });
});

describe('createAccountSchema mandatory field enforcement', () => {
  it('accepts a complete payload with all required fields', () => {
    const parsed = createAccountSchema.safeParse(buildValidCreatePayload());
    expect(parsed.success).toBe(true);
  });

  it('rejects missing phone_office, country_id, and account_source', () => {
    const payload = buildValidCreatePayload();
    const parsed = createAccountSchema.safeParse({
      ...payload,
      account: {
        account_name: 'Nguyễn Văn A',
        phone_office: '   ',
        relation_id: '1',
      },
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((issue) => issue.path.join('.'));
      expect(paths).toContain('account.phone_office');
      expect(paths).toContain('account.country_id');
      expect(paths).toContain('account.account_source');
    }
  });

  it('rejects any missing or invalid required custom field', () => {
    const payload = buildValidCreatePayload();
    const parsed = createAccountSchema.safeParse({
      ...payload,
      custom_fields: {
        ngay_cham_soc_kh: '   ',
        hinh_thuc_thu_thap_database: 0,
        khoa_tu_van: 190,
        dich_vu_quan_tam: 1,
        phan_loai_khach_hang: 96,
      },
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((issue) => issue.path.join('.'));
      expect(paths).toContain('custom_fields.ngay_cham_soc_kh');
      expect(paths).toContain('custom_fields.hinh_thuc_thu_thap_database');
      expect(paths).toContain('custom_fields.phan_loai_khach_hang_tinh_xa');
    }
  });

  it('keeps updateAccountSchema lenient for historical records', () => {
    const parsed = updateAccountSchema.safeParse({
      account: {
        account_name: 'Khách hàng cũ',
        relation_id: '1',
      },
    });

    expect(parsed.success).toBe(true);
  });
});
