/**
 * Retion Private Widget data contracts and local UI form state types.
 */

export interface RetionLabelItem {
  type?: string;
  text_color?: string;
  bg_color?: string;
  _id: string;
  title: string;
}

export interface RetionCustomerInfo {
  public_profile: {
    fb_page_id?: string;
    fb_client_id?: string;
    page_name?: string;
    client_name?: string;
    token_partner?: string;
    current_staff_id?: string;
    current_staff_name?: string;
    conversation_id?: string;
    page_id?: string;
    conversation_index?: number;
    last_ad_id?: string;
  };
  conversation_contact?: {
    client_phone?: string;
    client_email?: string;
  };
  conversation_message?: {
    last_read_message?: string;
    last_message_time?: number;
    last_message?: string;
    last_message_type?: string;
    platform_type?: string;
  };
  conversation_label?: {
    label_id: string[];
    snap_label: RetionLabelItem[];
  };
  conversation_last_note?: Record<string, unknown>;
  conversation_staff?: {
    fb_staff_id?: string;
    snap_staff?: {
      type?: string;
      is_auto_assign?: boolean;
      _id?: string;
      name?: string;
    };
  };
  conversation_chatbot?: {
    bbh_public_token?: string;
    bbh_private_token?: string;
  };
}

export interface RetionChatboxEvent {
  from?: 'CHATBOX' | string;
  type?: 'RELOAD' | string;
  payload?: {
    access_token?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface WidgetContactRow {
  local_id: string;
  contact_id?: string;
  first_name: string;
  email: string;
  phone_home: string;
  title: string;
}

export interface WidgetFormState {
  account_name: string;
  phone_office: string;
  email: string;
  gender: '' | '1' | '2';
  billing_address_street: string;
  /** Stored as HTML date format YYYY-MM-DD in UI state, converted to DD/MM/YYYY on submit. */
  birthday: string;
  account_types: string[];
  industry: string;
  country_id: string;
  province_id: string;
  district_id: string;
  utm_source: string;
  utm_campaign: string;
  contacts: WidgetContactRow[];
  custom_fields: Record<string, string | boolean>;
}

export interface DebugEventEntry {
  id: string;
  timestamp: string;
  kind: 'query_param' | 'post_message' | 'token_resolve' | 'getfly_api';
  summary: string;
  payload: unknown;
}
