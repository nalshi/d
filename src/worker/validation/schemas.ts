import { z } from 'zod';

const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function toAsciiDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGITS[ch] ?? ch);
}

/**
 * Normalizes a Yemeni phone number into `+9677XXXXXXXX` format.
 * Returns null if the number is invalid.
 */
export function normalizeYemenPhone(rawInput: string): string | null {
  const ascii = toAsciiDigits(rawInput).trim();
  const stripped = ascii.replace(/[\s\-().]/g, '');

  let local = stripped;
  if (local.startsWith('+967')) {
    local = local.slice(4);
  } else if (local.startsWith('00967')) {
    local = local.slice(5);
  } else if (local.startsWith('967') && local.length > 9) {
    local = local.slice(3);
  }

  if (local.startsWith('0') && local.length === 10) {
    local = local.slice(1);
  }

  if (!/^7\d{8}$/.test(local)) {
    return null;
  }

  return `+967${local}`;
}

export function isSafeUrlOrEmpty(val: string | null | undefined): boolean {
  if (!val || val.trim() === '') return true;
  const trimmed = val.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCleanText(val: string): string {
  // Collapse redundant internal whitespace/control chars while preserving newlines where needed
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export const publicRegistrationSchema = z.object({
  training_field_id: z.coerce.number().int().positive('معرّف المجال التدريبي غير صالح'),
  full_name: z
    .string('اسم المشارك الثلاثي مطلوب')
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 5 && v.length <= 120, 'يجب أن يتراوح الاسم بين 5 و120 حرفاً')
    .refine(
      (v) => v.split(/\s+/).filter(Boolean).length >= 3,
      'يرجى إدخال اسم المشارك الثلاثي كاملاً (ثلاث كلمات على الأقل)'
    ),
  university: z
    .string('اسم الجامعة مطلوب')
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 2 && v.length <= 150, 'يرجى إدخال اسم الجامعة بشكل صحيح'),
  gender: z.enum(['male', 'female'], 'يرجى اختيار الجنس (ذكر أو أنثى)'),
  major: z
    .string('التخصص مطلوب')
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 2 && v.length <= 150, 'يرجى إدخال التخصص بشكل صحيح'),
  phone: z
    .string('رقم المشارك مطلوب')
    .transform((v) => v.trim())
    .refine((v) => normalizeYemenPhone(v) !== null, {
      message: 'يرجى إدخال رقم هاتف يمني صحيح مكون من 9 أرقام يبدأ بـ 7 (مثال: 771234567)',
    }),
  email: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v.trim() : ''))
    .refine((v) => v === '' || (v.length <= 160 && z.email().safeParse(v).success), {
      message: 'صيغة البريد الإلكتروني غير صحيحة',
    }),
  bio: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizeCleanText(v) : ''))
    .refine((v) => v.length <= 2000, {
      message: 'الوصف التعريفي يجب ألا يتجاوز 2000 حرف',
    }),
});

export const trackOrderSchema = z.object({
  request_number: z
    .string('رقم الطلب مطلوب')
    .transform((v) => toAsciiDigits(v).trim().toUpperCase())
    .refine((v) => /^GP-\d{4}-\d{4,8}$/.test(v) || v.length >= 5, {
      message: 'صيغة رقم الطلب غير صحيحة',
    }),
  phone: z
    .string('رقم الهاتف مطلوب')
    .refine((v) => normalizeYemenPhone(v) !== null, {
      message: 'يرجى إدخال رقم هاتف يمني صحيح',
    }),
});

export const loginSchema = z.object({
  identifier: z
    .string('اسم المستخدم أو البريد الإلكتروني مطلوب')
    .transform((v) => v.trim())
    .refine((v) => v.length >= 3 && v.length <= 150, 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني'),
  password: z
    .string('كلمة المرور مطلوبة')
    .refine((v) => v.length >= 6 && v.length <= 128, 'كلمة المرور غير صالحة'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, 'كلمة المرور الحالية مطلوبة'),
  newPassword: z
    .string()
    .min(8, 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل')
    .max(128, 'كلمة المرور طويلة جداً'),
});

export const trainingFieldSchema = z.object({
  name: z
    .string('اسم المجال مطلوب')
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 2 && v.length <= 100, 'اسم المجال يجب أن يكون بين 2 و100 حرف'),
  slug: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim().toLowerCase() : '')),
  short_description: z
    .string('وصف المجال مطلوب')
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 5 && v.length <= 350, 'وصف المجال يجب أن يكون بين 5 و350 حرفاً'),
  icon_name: z
    .string()
    .optional()
    .default('Laptop')
    .transform((v) => v.trim() || 'Laptop'),
  image_url: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v.trim() : ''))
    .refine((v) => isSafeUrlOrEmpty(v), 'رابط الصورة غير صالح'),
  is_active: z.boolean().optional().default(true),
  sort_order: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

export const adminRegistrationUpdateSchema = z.object({
  full_name: z
    .string()
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 5 && v.length <= 120, 'الاسم الثلاثي مطلوب (5-120 حرفاً)'),
  university: z
    .string()
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 2 && v.length <= 150, 'اسم الجامعة مطلوب'),
  gender: z.enum(['male', 'female']),
  major: z
    .string()
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 2 && v.length <= 150, 'التخصص مطلوب'),
  phone: z
    .string()
    .refine((v) => normalizeYemenPhone(v) !== null, 'رقم الهاتف غير صالح'),
  email: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v.trim() : ''))
    .refine((v) => v === '' || z.email().safeParse(v).success, 'البريد الإلكتروني غير صالح'),
  bio: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizeCleanText(v) : ''))
    .refine((v) => v.length <= 2000, 'الوصف طويل جداً'),
  training_field_id: z.coerce.number().int().positive(),
  status: z.enum(['pending', 'approved', 'rejected', 'waitlisted']),
  admin_notes: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizeCleanText(v) : ''))
    .refine((v) => v.length <= 1000, 'الملاحظات طويلة جداً'),
});

export const faqSchema = z.object({
  question: z
    .string()
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 5 && v.length <= 300, 'نص السؤال يجب أن يكون بين 5 و300 حرف'),
  answer: z
    .string()
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 5 && v.length <= 2000, 'نص الإجابة يجب أن يكون بين 5 و2000 حرف'),
  sort_order: z.coerce.number().int().min(0).max(9999).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

export const registrationControlSchema = z.object({
  registration_open: z.boolean(),
  registration_closed_message: z
    .string()
    .transform(sanitizeCleanText)
    .refine((v) => v.length >= 5 && v.length <= 500, 'رسالة الإغلاق يجب أن تكون بين 5 و500 حرف'),
  registration_opens_at: z.string().optional().nullable().default(''),
  registration_closes_at: z.string().optional().nullable().default(''),
  duplicate_policy: z.enum(['single_registration', 'one_per_field']).optional().default('single_registration'),
});
