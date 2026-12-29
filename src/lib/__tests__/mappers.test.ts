import { describe, expect, it } from 'vitest';
import {
  buildCreateAccountPayload,
  buildUpdateAccountPayload,
  createEmptyFormState,
  extractPrefillFromRetion,
  formatBirthdayToGetfly,
  getActiveCustomFieldOptions,
  mapAccountDetailToForm,
  parseBirthdayFromGetfly,
  resolveCustomFieldControlType,
  resolveCustomFieldLabel,
  resolveCustomFieldOption,
} from '@/lib/mappers';
import type { GetflyAccountDetail, GetflyCustomField } from '@/types/getfly';
import type { RetionCustomerInfo } from '@/types/retion';

describe('mappers', () => {
  it('extractPrefillFromRetion only prefills basic account and referrer fields', () => {
    const retionInfo: RetionCustomerInfo = {
      public_profile: {
        client_name: 'Nguyễn Minh Anh',
        page_name: 'Thẩm Mỹ Viện JW',
        last_ad_id: 'ad_991122',
      },
      conversation_contact: {
        client_phone: '0909123456',
        client_email: 'minhanh@example.com',
      },
      conversation_message: {
        platform_type: 'FB_MESS',
        last_message: 'Tư vấn giúp em',
      },
    };

    const prefilled = extractPrefillFromRetion(retionInfo);

    expect(prefilled.account_name).toBe('Nguyễn Minh Anh');
    expect(prefilled.phone_office).toBe('0909123456');
    expect(prefilled.email).toBe('minhanh@example.com');
    expect(prefilled.utm_source).toBe('Facebook Messenger - Thẩm Mỹ Viện JW');
    expect(prefilled.utm_campaign).toBe('ad_991122');

    // Other Getfly fields must remain empty for manual staff input.
    expect(prefilled.gender).toBe('');
    expect(prefilled.birthday).toBe('');
    expect(prefilled.billing_address_street).toBe('');
    expect(prefilled.country_id).toBe('');
    expect(prefilled.province_id).toBe('');
    expect(prefilled.district_id).toBe('');
    expect(prefilled.account_types).toEqual([]);
    expect(prefilled.industry).toBe('');
    expect(prefilled.contacts).toEqual([]);
    expect(prefilled.custom_fields).toEqual({});
  });

  it('converts birthdays accurately between HTML date and Getfly formats', () => {
    expect(formatBirthdayToGetfly('1994-12-14')).toBe('14/12/1994');
    expect(formatBirthdayToGetfly('14/12/1994')).toBe('14/12/1994');
    expect(formatBirthdayToGetfly('')).toBe('');

    expect(parseBirthdayFromGetfly('14/12/1994')).toBe('1994-12-14');
    expect(parseBirthdayFromGetfly('2012-12-22')).toBe('2012-12-22');
    expect(parseBirthdayFromGetfly('0000-00-00')).toBe('');
    expect(parseBirthdayFromGetfly(null)).toBe('');
  });

  it('buildCreateAccountPayload omits empty contacts/referrer and serializes custom_fields', () => {
    const customFields: GetflyCustomField[] = [
      {
        field_id: '1',
        field_htmltype: 'checkbox',
        field_name: 'vip_flag',
        field_description: 'Khách VIP',
        options: [],
      },
      {
        field_id: '2',
        field_htmltype: 'select',
        field_name: 'so_thich',
        field_description: 'Sở thích',
        options: [],
      },
    ];

    const form = createEmptyFormState();
    form.account_name = '  Công ty Bình Minh ';
    form.phone_office = '0900000005';
    form.gender = '2';
    form.birthday = '1990-05-20';
    form.account_types = ['1', '3'];
    form.industry = '2';
    form.custom_fields = {
      vip_flag: true,
      so_thich: '41',
    };

    const payload = buildCreateAccountPayload(form, customFields);

    expect(payload.account).toEqual({
      account_name: 'Công ty Bình Minh',
      phone_office: '0900000005',
      gender: 2,
      birthday: '20/05/1990',
      account_type: '1,3',
      industry: 2,
      relation_id: '1',
    });
    expect(payload.contacts).toBeUndefined();
    expect(payload.referrer).toBeUndefined();
    expect(payload.custom_fields).toEqual({
      vip_flag: 1,
      so_thich: 41,
    });
  });

  it('buildUpdateAccountPayload omits contacts when contactsDirty is false and uses industry_id', () => {
    const form = createEmptyFormState();
    form.account_name = 'Công ty ABC';
    form.industry = '5';
    form.contacts = [
      {
        local_id: 'existing-156',
        contact_id: '156',
        first_name: 'Nguyễn Văn A',
        email: 'a@example.com',
        phone_home: '0900000011',
        title: 'Giám đốc',
      },
    ];

    const cleanPayload = buildUpdateAccountPayload(form, false);
    expect(cleanPayload.account.industry_id).toBe(5);
    expect('industry' in cleanPayload.account).toBe(false);
    expect(cleanPayload.contacts).toBeUndefined();

    const dirtyPayload = buildUpdateAccountPayload(form, true);
    expect(dirtyPayload.contacts).toEqual([
      {
        contact_id: '156',
        first_name: 'Nguyễn Văn A',
        email: 'a@example.com',
        phone_home: '0900000011',
        title: 'Giám đốc',
      },
    ]);
  });

  it('mapAccountDetailToForm maps Getfly account detail back into UI state', () => {
    const customFields: GetflyCustomField[] = [
      {
        field_id: '10',
        field_htmltype: 'checkbox',
        field_name: 'vip_flag',
        field_description: 'VIP',
        options: [],
      },
      {
        field_id: '11',
        field_htmltype: 'input',
        field_name: 'ghi_chu_rieng',
        field_description: 'Ghi chú',
        options: [],
      },
    ];

    const detail: GetflyAccountDetail = {
      info: {
        account_id: '101',
        account_code: 'KH101',
        account_name: 'Trần Thị B',
        phone: '0911222333',
        email: 'b@example.com',
        address: '123 Lê Lợi',
        birthday: '1995-08-15',
        account_type: '2,4',
        country_id: '1',
        province_id: '2',
        district_id: '0',
        industry_id: '3',
        gender: '1',
        vip_flag: '1',
        ghi_chu_rieng: 'Khách tiềm năng',
      },
      contacts: [
        {
          contact_id: '55',
          first_name: 'Lê Văn C',
          phone_mobile: '0988777666',
          email: 'c@example.com',
          title: 'Trưởng phòng',
        },
      ],
    };

    const hydrated = mapAccountDetailToForm(detail, customFields);

    expect(hydrated.account_name).toBe('Trần Thị B');
    expect(hydrated.phone_office).toBe('0911222333');
    expect(hydrated.billing_address_street).toBe('123 Lê Lợi');
    expect(hydrated.birthday).toBe('1995-08-15');
    expect(hydrated.account_types).toEqual(['2', '4']);
    expect(hydrated.district_id).toBe('');
    expect(hydrated.gender).toBe('1');
    expect(hydrated.custom_fields).toEqual({
      vip_flag: true,
      ghi_chu_rieng: 'Khách tiềm năng',
    });
    expect(hydrated.contacts).toHaveLength(1);
    expect(hydrated.contacts[0].contact_id).toBe('55');
    expect(hydrated.contacts[0].phone_home).toBe('0988777666');
  });

  it('resolves Getfly list_value labels, trims whitespace, and filters invalid options', () => {
    expect(
      resolveCustomFieldOption({
        field_id: '141',
        list_option_id: '322',
        list_value: 'DATA NÓNG',
        invalid: '0',
      })
    ).toEqual({ id: '322', label: 'DATA NÓNG' });

    expect(
      resolveCustomFieldOption({
        field_id: '139',
        list_option_id: '310',
        list_value: 'Fanpage Răng Hàm Mặt ',
        invalid: '0',
      })
    ).toEqual({ id: '310', label: 'Fanpage Răng Hàm Mặt' });

    expect(
      resolveCustomFieldOption({
        option_id: '7',
        name: 'Fallback Name',
      })
    ).toEqual({ id: '7', label: 'Fallback Name' });

    const options = [
      { field_id: '141', list_option_id: '322', list_value: 'DATA NÓNG', invalid: '0' },
      { field_id: '141', list_option_id: '323', list_value: 'DATA CŨ ẨN', invalid: '1' },
      { field_id: '141', list_option_id: '324', list_value: 'DATA LẠNH', invalid: 0 },
      { field_id: '141', list_option_id: '325', list_value: 'DATA SỐ ẨN', invalid: 1 },
    ];

    expect(getActiveCustomFieldOptions(options)).toEqual([
      { id: '322', label: 'DATA NÓNG' },
      { id: '324', label: 'DATA LẠNH' },
    ]);

    // Preserve currently selected historical option even when invalid === '1'.
    expect(getActiveCustomFieldOptions(options, '323')).toEqual([
      { id: '322', label: 'DATA NÓNG' },
      { id: '323', label: 'DATA CŨ ẨN' },
      { id: '324', label: 'DATA LẠNH' },
    ]);
  });

  it('maps Getfly field_htmltype values to the expected UI control types', () => {
    expect(resolveCustomFieldControlType('select')).toBe('select');
    expect(resolveCustomFieldControlType('datetime')).toBe('datetime-local');
    expect(resolveCustomFieldControlType(' DATETIME ')).toBe('datetime-local');
    expect(resolveCustomFieldControlType('textinput')).toBe('text');
    expect(resolveCustomFieldControlType('input')).toBe('text');
    expect(resolveCustomFieldControlType('textarea')).toBe('textarea');
    expect(resolveCustomFieldControlType('checkbox')).toBe('checkbox');
    expect(resolveCustomFieldControlType('href')).toBe('url');
    expect(resolveCustomFieldControlType('unknown_future_type')).toBe('text');
  });

  it('overrides mo_ta_nhu_cau ("Mô tả nhu cầu") to textarea with staff guidance label', () => {
    expect(resolveCustomFieldControlType('textinput', 'mo_ta_nhu_cau')).toBe(
      'textarea'
    );
    expect(
      resolveCustomFieldControlType('textinput', 'google_sheet_quoc_gia')
    ).toBe('text');

    expect(
      resolveCustomFieldLabel({
        field_name: 'mo_ta_nhu_cau',
        field_description: 'Mô tả nhu cầu',
      })
    ).toBe('Mô tả nhu cầu (Trực chat tóm tắt nhu cầu kèm link chat)');

    expect(
      resolveCustomFieldLabel({
        field_name: 'mo_ta_nhu_cau',
        field_description:
          'Mô tả nhu cầu (Trực chat tóm tắt nhu cầu kèm link chat)',
      })
    ).toBe('Mô tả nhu cầu (Trực chat tóm tắt nhu cầu kèm link chat)');

    expect(
      resolveCustomFieldLabel({
        field_name: 'google_sheet_quoc_gia',
        field_description: 'Google Sheet Quốc gia',
      })
    ).toBe('Google Sheet Quốc gia');
  });

  it('overrides ngay_phau_thuat ("Ngày phẫu thuật") to datetime-local with round-trip formatting', () => {
    expect(resolveCustomFieldControlType('textinput', 'ngay_phau_thuat')).toBe(
      'datetime-local'
    );

    const definitions: GetflyCustomField[] = [
      {
        field_id: '126',
        field_htmltype: 'textinput',
        field_name: 'ngay_phau_thuat',
        field_description: 'Ngày phẫu thuật',
        options: [],
      },
    ];

    const form = createEmptyFormState();
    form.account_name = 'Trần Thị G';
    form.custom_fields = {
      ngay_phau_thuat: '2026-12-30T09:15',
    };

    const payload = buildCreateAccountPayload(form, definitions);
    expect(payload.custom_fields).toEqual({
      ngay_phau_thuat: '30/12/2026 09:15',
    });

    const detail: GetflyAccountDetail = {
      info: {
        account_id: '300',
        account_code: 'KH300',
        account_name: 'Trần Thị G',
        ngay_phau_thuat: '30/12/2026 09:15',
      },
      contacts: [],
    };
    expect(mapAccountDetailToForm(detail, definitions).custom_fields).toEqual({
      ngay_phau_thuat: '2026-12-30T09:15',
    });
  });

  it('round-trips Getfly datetime, select, and textinput custom fields accurately', () => {
    const definitions: GetflyCustomField[] = [
      {
        field_id: '101',
        field_htmltype: 'datetime',
        field_name: 'ngay_hen_neu_co',
        field_description: 'Ngày đặt hẹn',
        options: [],
      },
      {
        field_id: '141',
        field_htmltype: 'select',
        field_name: 'phan_loai_data_trong_ngay_tao_co_hoi',
        field_description: 'Phân loại Data trong ngày tạo cơ hội',
        options: [
          {
            field_id: '141',
            list_option_id: '322',
            list_value: 'DATA NÓNG',
            invalid: '0',
          },
        ],
      },
      {
        field_id: '132',
        field_htmltype: 'textinput',
        field_name: 'mo_ta_nhu_cau',
        field_description: 'Mô tả nhu cầu',
        options: [],
      },
    ];

    const form = createEmptyFormState();
    form.account_name = 'Nguyễn Thị D';
    form.custom_fields = {
      ngay_hen_neu_co: '2026-12-29T14:30',
      phan_loai_data_trong_ngay_tao_co_hoi: '322',
      mo_ta_nhu_cau: 'Tư vấn nâng mũi',
    };

    const created = buildCreateAccountPayload(form, definitions);
    expect(created.custom_fields).toEqual({
      ngay_hen_neu_co: '29/12/2026 14:30',
      phan_loai_data_trong_ngay_tao_co_hoi: 322,
      mo_ta_nhu_cau: 'Tư vấn nâng mũi',
    });

    const updated = buildUpdateAccountPayload(form, false, definitions);
    expect(updated.custom_fields).toEqual({
      ngay_hen_neu_co: '29/12/2026 14:30',
      phan_loai_data_trong_ngay_tao_co_hoi: 322,
      mo_ta_nhu_cau: 'Tư vấn nâng mũi',
    });

    const detailIso: GetflyAccountDetail = {
      info: {
        account_id: '200',
        account_code: 'KH200',
        account_name: 'Nguyễn Thị D',
        ngay_hen_neu_co: '2026-12-29 14:30:00',
        phan_loai_data_trong_ngay_tao_co_hoi: '322',
        mo_ta_nhu_cau: 'Tư vấn nâng mũi',
      },
      contacts: [],
    };
    expect(mapAccountDetailToForm(detailIso, definitions).custom_fields).toEqual({
      ngay_hen_neu_co: '2026-12-29T14:30',
      phan_loai_data_trong_ngay_tao_co_hoi: '322',
      mo_ta_nhu_cau: 'Tư vấn nâng mũi',
    });

    const detailDmy: GetflyAccountDetail = {
      info: {
        account_id: '201',
        account_code: 'KH201',
        account_name: 'Nguyễn Thị E',
        ngay_hen_neu_co: '29/12/2026 14:30',
        phan_loai_data_trong_ngay_tao_co_hoi: '322',
        mo_ta_nhu_cau: '',
      },
      contacts: [],
    };
    expect(mapAccountDetailToForm(detailDmy, definitions).custom_fields).toEqual({
      ngay_hen_neu_co: '2026-12-29T14:30',
      phan_loai_data_trong_ngay_tao_co_hoi: '322',
      mo_ta_nhu_cau: '',
    });

    const detailZero: GetflyAccountDetail = {
      info: {
        account_id: '202',
        account_code: 'KH202',
        account_name: 'Nguyễn Thị F',
        ngay_hen_neu_co: '0000-00-00 00:00:00',
      },
      contacts: [],
    };
    expect(mapAccountDetailToForm(detailZero, definitions).custom_fields).toEqual(
      {
        ngay_hen_neu_co: '',
        phan_loai_data_trong_ngay_tao_co_hoi: '',
        mo_ta_nhu_cau: '',
      }
    );
  });

  it('always sends relation_id "1" and maps labels to numeric IDs for account_source, account_types, and select custom fields', () => {
    const sources = [
      {
        source_id: '53',
        source_name: 'Facebook Inbox_TN_TM',
        source_code: 'facebook_inboxtntm',
      },
    ];
    const definitions: GetflyCustomField[] = [
      {
        field_id: '141',
        field_htmltype: 'select',
        field_name: 'phan_loai_data_trong_ngay_tao_co_hoi',
        field_description: 'Phân loại Data',
        options: [
          {
            field_id: '141',
            list_option_id: '322',
            list_value: 'DATA NÓNG',
            invalid: '0',
          },
        ],
      },
    ];

    const detail: GetflyAccountDetail = {
      info: {
        account_id: '13',
        account_code: 'KH0013',
        account_name: 'Bùi Thị Hiền',
        relation_id: '20',
        account_source: 'Facebook Inbox_TN_TM',
        account_type: '7,18,7,invalid,51,0,51',
        industry: '4',
        phan_loai_data_trong_ngay_tao_co_hoi: 'DATA NÓNG',
      },
      contacts: [],
    };

    const hydrated = mapAccountDetailToForm(detail, definitions, sources);
    expect(hydrated.account_source).toBe('53');
    expect(hydrated.account_types).toEqual(['7', '18', '51']);
    expect(hydrated.industry).toBe('4');
    expect(hydrated.custom_fields).toEqual({
      phan_loai_data_trong_ngay_tao_co_hoi: '322',
    });

    // Ensure unresolved select labels are dropped instead of sent to Getfly.
    const form = {
      ...hydrated,
      custom_fields: {
        phan_loai_data_trong_ngay_tao_co_hoi: 'UNKNOWN LABEL',
      },
    };
    const createPayload = buildCreateAccountPayload(form, definitions, sources);
    expect(createPayload.account.relation_id).toBe('1');
    expect(createPayload.account.account_source).toBe(53);
    expect(createPayload.account.account_type).toBe('7,18,51');
    expect(createPayload.custom_fields).toBeUndefined();

    const updatePayload = buildUpdateAccountPayload(
      hydrated,
      false,
      definitions,
      sources
    );
    expect(updatePayload.account.relation_id).toBe('1');
    expect(updatePayload.account.account_source).toBe(53);
    expect(updatePayload.custom_fields).toEqual({
      phan_loai_data_trong_ngay_tao_co_hoi: 322,
    });
  });
});
