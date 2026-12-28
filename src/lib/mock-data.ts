import type { RetionCustomerInfo } from '@/types/retion';

export interface MockConversationPreset {
  id: string;
  label: string;
  channelBadge: string;
  info: RetionCustomerInfo;
}

export const MOCK_CONVERSATIONS: MockConversationPreset[] = [
  {
    id: 'fb-mess-1',
    label: 'Facebook Messenger — Nguyễn Minh Anh (SĐT có sẵn)',
    channelBadge: 'FB_MESS',
    info: {
      public_profile: {
        fb_page_id: '107293705688012',
        fb_client_id: '3172193943399640',
        page_name: 'Thẩm Mỹ Viện JW Hàn Quốc',
        client_name: 'Nguyễn Minh Anh',
        current_staff_id: 'staff_01',
        current_staff_name: 'Trần Thu Hà',
        conversation_id: 'conv_fb_88412',
        page_id: '1591257820328477',
        last_ad_id: 'ad_23859102941',
      },
      conversation_contact: {
        client_phone: '0909123456',
        client_email: 'minhanh.nguyen@example.com',
      },
      conversation_message: {
        platform_type: 'FB_MESS',
        last_message: 'Chị muốn đặt lịch tư vấn nâng mũi vào cuối tuần này',
        last_message_time: Date.now(),
        last_message_type: 'client',
      },
      conversation_label: {
        label_id: ['lbl_hot'],
        snap_label: [
          {
            _id: 'lbl_hot',
            title: 'Khách quan tâm',
            bg_color: '#f97316',
            text_color: '#ffffff',
            type: 'CONVERSATION',
          },
        ],
      },
    },
  },
  {
    id: 'zalo-personal-1',
    label: 'Zalo Cá nhân — Lê Hoàng Nam',
    channelBadge: 'ZALO_PERSONAL',
    info: {
      public_profile: {
        page_name: 'Zalo CSKH Quận 1',
        client_name: 'Lê Hoàng Nam',
        current_staff_name: 'Phạm Văn Dũng',
        conversation_id: 'conv_zalo_11209',
        page_id: 'zalo_84912345678',
      },
      conversation_contact: {
        client_phone: '0918765432',
        client_email: '',
      },
      conversation_message: {
        platform_type: 'ZALO_PERSONAL',
        last_message: 'Gửi giúp anh bảng giá dịch vụ nhé em',
        last_message_time: Date.now(),
        last_message_type: 'client',
      },
      conversation_label: {
        label_id: [],
        snap_label: [],
      },
    },
  },
  {
    id: 'tiktok-1',
    label: 'TikTok Business — Trần Thảo Vy',
    channelBadge: 'TIKTOK',
    info: {
      public_profile: {
        page_name: 'TikTok Official Channel',
        client_name: 'Trần Thảo Vy',
        current_staff_name: 'Lê Ngọc Mai',
        conversation_id: 'conv_tt_55021',
        page_id: 'tt_9920192',
        last_ad_id: 'tt_camp_summer_2026',
      },
      conversation_contact: {
        client_phone: '0987654321',
        client_email: 'thaovy.tran@example.com',
      },
      conversation_message: {
        platform_type: 'TIKTOK',
        last_message: 'Shop cho mình hỏi chi phí gói chăm sóc da',
        last_message_time: Date.now(),
        last_message_type: 'client',
      },
    },
  },
  {
    id: 'website-1',
    label: 'Website Livechat — Khách chưa có SĐT',
    channelBadge: 'WEBSITE',
    info: {
      public_profile: {
        page_name: 'thammyhanquoc.vn',
        client_name: 'Khách Website #402',
        current_staff_name: 'Trần Thu Hà',
        conversation_id: 'conv_web_402',
        page_id: 'web_main_site',
      },
      conversation_contact: {
        client_phone: '',
        client_email: 'guest402@example.com',
      },
      conversation_message: {
        platform_type: 'WEBSITE',
        last_message: 'Mình cần tư vấn dịch vụ qua điện thoại',
        last_message_time: Date.now(),
        last_message_type: 'client',
      },
    },
  },
];
