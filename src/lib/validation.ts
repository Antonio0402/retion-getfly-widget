import { z } from 'zod';
import { REQUIRED_CUSTOM_FIELDS } from './required-fields';

/**
 * Validates YYYY-MM-DD (HTML date input) or DD/MM/YYYY (Getfly format) when non-empty.
 */
const birthdayStringSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === '' ||
      /^\d{4}-\d{2}-\d{2}$/.test(val) ||
      /^\d{2}\/\d{2}\/\d{4}$/.test(val),
    {
      message: 'Ngày sinh phải đúng định dạng YYYY-MM-DD hoặc DD/MM/YYYY',
    }
  );

const optionalEmailSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || z.string().email().safeParse(val).success, {
    message: 'Email không đúng định dạng',
  });

export const contactInputSchema = z.object({
  contact_id: z.string().trim().optional(),
  first_name: z.string().trim().min(1, 'Tên người liên hệ là bắt buộc'),
  email: optionalEmailSchema.optional(),
  phone_home: z.string().trim().optional(),
  title: z.string().trim().optional(),
});

export const accountInputSchema = z.object({
  account_name: z.string().trim().min(1, 'Tên khách hàng là bắt buộc'),
  phone_office: z.string().trim().optional(),
  email: optionalEmailSchema.optional(),
  gender: z.union([z.literal(1), z.literal(2)]).optional(),
  billing_address_street: z.string().trim().optional(),
  birthday: birthdayStringSchema.optional(),
  account_type: z.string().trim().optional(),
  industry: z.union([z.number().int().positive(), z.string().trim()]).optional(),
  country_id: z.number().int().positive().optional(),
  province_id: z.number().int().positive().optional(),
  district_id: z.number().int().positive().optional(),
  relation_id: z.literal('1').default('1'),
  account_source: z.number().int().positive().optional(),
});

export const accountUpdateInputSchema = accountInputSchema
  .omit({ industry: true })
  .extend({
    industry_id: z.number().int().positive().optional(),
  });

export const referrerSchema = z.object({
  utm_source: z.string().trim().optional(),
  utm_campaign: z.string().trim().optional(),
});

export const customFieldsRecordSchema = z.record(
  z.string(),
  z.union([z.string(), z.number()])
);

export const createAccountSchema = z
  .object({
    account: accountInputSchema,
    contacts: z.array(contactInputSchema).optional(),
    referrer: referrerSchema.optional(),
    custom_fields: customFieldsRecordSchema.optional(),
    campaign_id: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    // Enforce all Getfly fields marked mandatory (`Bắt buộc = Có`) on create.
    // `relation_id` is already defaulted/enforced to literal '1'.
    if (!data.account.phone_office || !data.account.phone_office.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['account', 'phone_office'],
        message: 'Điện thoại là bắt buộc',
      });
    }

    if (!data.account.country_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['account', 'country_id'],
        message: 'Quốc gia là bắt buộc',
      });
    }

    if (!data.account.account_source) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['account', 'account_source'],
        message: 'Nguồn Database là bắt buộc',
      });
    }

    const customFields = data.custom_fields ?? {};
    for (const field of REQUIRED_CUSTOM_FIELDS) {
      const value = customFields[field.field_name];
      const isMissing =
        value === undefined ||
        (typeof value === 'string' && value.trim().length === 0) ||
        (typeof value === 'number' && (!Number.isFinite(value) || value <= 0));

      if (isMissing) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['custom_fields', field.field_name],
          message: `${field.label} là bắt buộc`,
        });
      }
    }
  });

export const updateAccountSchema = z.object({
  account: accountUpdateInputSchema,
  contacts: z.array(contactInputSchema).optional(),
  referrer: referrerSchema.optional(),
  custom_fields: customFieldsRecordSchema.optional(),
  campaign_id: z.string().trim().optional(),
});

export const campaignQuerySchema = z.object({
  q: z.string().trim().default(''),
  limit: z.coerce.number().int().min(1).max(9).default(8),
  page: z.coerce.number().int().min(1).default(1),
});

export const userQuerySchema = z.object({
  q: z.string().trim().default(''),
  limit: z.coerce.number().int().min(1).max(9).default(8),
  page: z.coerce.number().int().min(1).default(1),
});

export const changeManagerSchema = z.object({
  account_manager: z.coerce
    .number()
    .int('ID người phụ trách phải là số nguyên')
    .min(0, 'ID người phụ trách không hợp lệ'),
});

export const searchQuerySchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập số điện thoại cần tìm')
    .refine(
      (val) => {
        if (!/^[+\d\s().-]+$/.test(val)) {
          return false;
        }
        const digits = val.replace(/\D/g, '');
        return digits.length >= 8 && digits.length <= 15;
      },
      { message: 'Số điện thoại không hợp lệ (cần 8–15 chữ số)' }
    ),
  limit: z.coerce.number().int().min(1).max(9).default(8),
  page: z.coerce.number().int().min(1).default(1),
});

export const retionOAuthSchema = z.object({
  access_token: z.string().trim().min(1, 'Thiếu access_token từ Retion.'),
  token_partner: z.string().trim().optional(),
  passcode: z.string().trim().optional(),
});

export const retionResolveSchema = z
  .object({
    partner_token: z.string().trim().optional(),
    access_token: z.string().trim().optional(),
    client_id: z.string().trim().optional(),
    message_id: z.string().trim().optional(),
    comment_id: z.string().trim().optional(),
  })
  .refine((data) => Boolean(data.partner_token || data.access_token), {
    message: 'Thiếu partner_token hoặc access_token để giải mã.',
  });
