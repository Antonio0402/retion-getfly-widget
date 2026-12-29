/**
 * Getfly CRM API v4.0 (/api/v3/*) data contracts and metadata types.
 */

export type GetflyGender = 1 | 2;

export interface GetflyAccountInput {
  account_name: string;
  phone_office?: string;
  email?: string;
  gender?: GetflyGender;
  billing_address_street?: string;
  birthday?: string;
  account_type?: string;
  industry?: number | string;
  country_id?: number;
  province_id?: number;
  district_id?: number;
  relation_id: '1';
  account_source?: number;
}

export interface GetflyAccountUpdateInput {
  account_name: string;
  phone_office?: string;
  email?: string;
  gender?: GetflyGender;
  billing_address_street?: string;
  birthday?: string;
  account_type?: string;
  industry_id?: number;
  country_id?: number;
  province_id?: number;
  district_id?: number;
  relation_id: '1';
  account_source?: number;
}

export interface GetflyContactInput {
  contact_id?: string;
  first_name: string;
  email?: string;
  phone_home?: string;
  title?: string;
}

export interface GetflyReferrerInput {
  utm_source?: string;
  utm_campaign?: string;
}

export type GetflyCustomFieldValue = string | number;

export interface GetflyCreatePayload {
  account: GetflyAccountInput;
  contacts?: GetflyContactInput[];
  referrer?: GetflyReferrerInput;
  custom_fields?: Record<string, GetflyCustomFieldValue>;
  campaign_id?: string;
}

export interface GetflyUpdatePayload {
  account: GetflyAccountUpdateInput;
  contacts?: GetflyContactInput[];
  referrer?: GetflyReferrerInput;
  custom_fields?: Record<string, GetflyCustomFieldValue>;
  campaign_id?: string;
}

export interface GetflyContactRecord {
  contact_id: string;
  first_name: string;
  last_name?: string | null;
  phone_mobile?: string | null;
  email?: string | null;
  description?: string | null;
  title?: string | null;
}

export interface GetflyAccountListItem {
  account_id: string;
  account_code: string;
  account_name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  logo?: string | null;
  birthday?: string | null;
  description?: string | null;
  created_at?: string | null;
  account_type?: string | null;
  manager_user_name?: string | null;
  manager_email?: string | null;
  contacts?: GetflyContactRecord[];
}

export interface GetflyAccountListResponse {
  records: GetflyAccountListItem[];
  pagination: {
    page: number;
    total_record: number;
    total_page: number;
  };
}

export interface GetflyAccountDetailInfo {
  account_id: string;
  account_code: string;
  account_name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  birthday?: string | null;
  description?: string | null;
  relation_id?: string | null;
  revenue?: string | null;
  account_type?: string | null;
  created_at?: string | null;
  account_source?: string | null;
  creator_name?: string | null;
  country_id?: string | number | null;
  province_id?: string | number | null;
  district_id?: string | number | null;
  province_name?: string | null;
  district_name?: string | null;
  country_name?: string | null;
  industry?: string | number | null;
  industry_id?: string | number | null;
  industry_name?: string | null;
  gender?: string | number | null;
  account_manager?: string | number | null;
  [customFieldKey: string]: unknown;
}

export interface GetflyAccountDetail {
  info: GetflyAccountDetailInfo;
  contacts: GetflyContactRecord[];
}

export type GetflyCustomFieldHtmlType =
  | 'textinput'
  | 'input'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'datetime'
  | 'href';

export interface GetflyCustomFieldOption {
  list_option_id?: string | number;
  option_id?: string | number;
  field_id?: string | number;
  list_value?: string;
  invalid?: string | number;
  value?: string | number;
  name?: string;
  label?: string;
  title?: string;
}

export interface GetflyCustomField {
  field_id: string;
  field_htmltype: GetflyCustomFieldHtmlType | string;
  field_name: string;
  field_description: string;
  options: GetflyCustomFieldOption[];
}

export interface GetflyAccountType {
  account_type_id: string;
  account_type_name: string;
  description?: string;
  invalid?: string;
  parent_id?: string;
  level?: string;
  title?: string;
}

export interface GetflyIndustry {
  industry_id: string;
  industry_name: string;
  description?: string | null;
  invalid?: string;
}

export interface GetflySource {
  source_id: string;
  source_name: string;
  source_code?: string;
  source_order?: string;
}

export interface GetflyRelation {
  relation_id: string;
  relation_name: string;
  relation_code?: string;
  description?: string;
}

export interface GetflyCountry {
  country_id: string;
  country_code?: string | null;
  country_name: string;
  international_name?: string | null;
}

export interface GetflyProvince {
  province_id: string;
  province_name: string;
}

export interface GetflyDistrict {
  district_id: string;
  district_name: string;
}

export interface GetflyCampaignRaw {
  campaign_id: string;
  campaign_name: string;
  token_api?: string;
  description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

/**
 * Client-safe campaign projection with server-only `token_api` omitted.
 */
export interface GetflyCampaignItem {
  campaign_id: string;
  campaign_name: string;
  description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface GetflyCampaignListResponse {
  records: GetflyCampaignItem[];
  pagination: {
    page: number;
    total_record: number;
    total_page: number;
  };
}

export interface GetflyUserItem {
  id: string;
  name: string;
  dept_id?: string | null;
  dept_name?: string | null;
  email?: string | null;
  mobile?: string | null;
}

export interface GetflyUserListResponse {
  records: GetflyUserItem[];
  pagination: {
    page: number;
    total_record: number;
    total_page: number;
  };
}

export interface GetflyMetadataBundle {
  types: GetflyAccountType[];
  industries: GetflyIndustry[];
  sources: GetflySource[];
  relations: GetflyRelation[];
  customFields: GetflyCustomField[];
  countries: GetflyCountry[];
  warnings: string[];
}
