import { describe, expect, it } from 'vitest';
import {
  buildCreateAccountPayload,
  buildUpdateAccountPayload,
  createEmptyFormState,
  extractPrefillFromRetion,
  formatBirthdayToGetfly,
  mapAccountDetailToForm,
  parseBirthdayFromGetfly,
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
});
