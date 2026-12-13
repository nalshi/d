import type {
  DuplicatePolicy,
  EffectiveRegistrationStatus,
  PillarItem,
  PlatformSettingsMap,
} from '../types';

export const DEFAULT_PILLARS: PillarItem[] = [
  {
    title: 'اكتساب المهارات',
    description: 'تنمية القدرات العملية والمعرفية في التخصصات الأكثر طلباً في سوق العمل.',
  },
  {
    title: 'بناء الخبرات',
    description: 'تجربة تطبيقية منظمة تربط الجانب الأكاديمي بالبيئة المهنية الواقعية.',
  },
  {
    title: 'صناعة المستقبل',
    description: 'تهيئة المشاركين للانطلاق نحو مسارات وظيفية وقيادية واعدة.',
  },
];

export const DEFAULT_SETTINGS: PlatformSettingsMap = {
  site_name_ar: 'المنصة العالمية',
  site_name_en: 'GLOBAL PLATFORM',
  tagline: 'نصنع الفرص، ونبني المستقبل.',
  site_description:
    'منصة رقمية متخصصة في عرض مجالات التدريب واستقبال طلبات تسجيل المشاركين لإعداد كوادر مؤهلة لسوق العمل.',
  logo_url: '',
  primary_color: '#10243A',
  secondary_color: '#1769AA',
  accent_color: '#18A6A6',
  hero_title: 'مستقبلك يبدأ بخطوة.. وخطوتك تبدأ من هنا',
  hero_subtitle:
    'اكتشف فرصك، اختر مجال التدريب الذي يناسب طموحاتك، وانضم إلى تجربة تطويرية تمنحك المعرفة والمهارات اللازمة لصناعة مستقبلك المهني.',
  about_title: 'من نحن؟',
  about_description:
    'المنصة العالمية مساحة رقمية تهدف إلى ربط الطموحات بالفرص، من خلال إتاحة مجالات تدريب متنوعة تساعد المشاركين على اكتساب الخبرات وتطوير المهارات والاستعداد لسوق العمل.',
  about_pillars: JSON.stringify(DEFAULT_PILLARS),
  contact_email: 'info@globalplatform.org',
  contact_phone: '+967 1 000 000',
  contact_address: 'صنعاء - الجمهورية اليمنية',
  registration_open: 'true',
  registration_closed_message:
    'عذراً، التسجيل مغلق حالياً. يرجى متابعة المنصة لمعرفة مواعيد الدورات التدريبية القادمة.',
  registration_opens_at: '',
  registration_closes_at: '',
  duplicate_policy: 'single_registration',
  registration_success_title: 'تم استلام طلب تسجيلك بنجاح!',
  registration_success_message:
    'شكراً لانضمامك إلى المنصة العالمية. تم تسجيل بياناتك بنجاح، ونتمنى لك تجربة تدريبية مثمرة.',
};

export const SETTING_GROUPS: Record<keyof PlatformSettingsMap, string> = {
  site_name_ar: 'branding',
  site_name_en: 'branding',
  tagline: 'branding',
  site_description: 'branding',
  logo_url: 'branding',
  primary_color: 'theme',
  secondary_color: 'theme',
  accent_color: 'theme',
  hero_title: 'content',
  hero_subtitle: 'content',
  about_title: 'content',
  about_description: 'content',
  about_pillars: 'content',
  contact_email: 'contact',
  contact_phone: 'contact',
  contact_address: 'contact',
  registration_open: 'registration',
  registration_closed_message: 'registration',
  registration_opens_at: 'registration',
  registration_closes_at: 'registration',
  duplicate_policy: 'registration',
  registration_success_title: 'registration',
  registration_success_message: 'registration',
};

export async function getPlatformSettings(db: D1Database): Promise<PlatformSettingsMap> {
  const { results } = await db
    .prepare('SELECT key, value FROM platform_settings')
    .all<{ key: string; value: string }>();

  const merged: PlatformSettingsMap = { ...DEFAULT_SETTINGS };
  for (const row of results) {
    if (row.key in merged) {
      (merged as unknown as Record<string, string>)[row.key] = row.value;
    }
  }
  return merged;
}

export function computeRegistrationStatus(
  settings: PlatformSettingsMap,
  now = new Date()
): EffectiveRegistrationStatus {
  const manualOpen = settings.registration_open === 'true';
  const opensAt = settings.registration_opens_at.trim();
  const closesAt = settings.registration_closes_at.trim();
  const duplicatePolicy: DuplicatePolicy =
    settings.duplicate_policy === 'one_per_field' ? 'one_per_field' : 'single_registration';

  if (!manualOpen) {
    return {
      isOpen: false,
      manualOpen: false,
      reason: 'manual_closed',
      closedMessage: settings.registration_closed_message,
      opensAt,
      closesAt,
      duplicatePolicy,
    };
  }

  if (opensAt) {
    const startMs = Date.parse(opensAt);
    if (!Number.isNaN(startMs) && now.getTime() < startMs) {
      return {
        isOpen: false,
        manualOpen: true,
        reason: 'before_start',
        closedMessage: settings.registration_closed_message,
        opensAt,
        closesAt,
        duplicatePolicy,
      };
    }
  }

  if (closesAt) {
    const endMs = Date.parse(closesAt);
    if (!Number.isNaN(endMs) && now.getTime() > endMs) {
      return {
        isOpen: false,
        manualOpen: true,
        reason: 'after_end',
        closedMessage: settings.registration_closed_message,
        opensAt,
        closesAt,
        duplicatePolicy,
      };
    }
  }

  return {
    isOpen: true,
    manualOpen: true,
    reason: 'open',
    closedMessage: settings.registration_closed_message,
    opensAt,
    closesAt,
    duplicatePolicy,
  };
}

export function parsePillars(raw: string): PillarItem[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .filter((item) => item && typeof item.title === 'string' && typeof item.description === 'string')
        .slice(0, 6);
    }
  } catch {
    // fallback
  }
  return DEFAULT_PILLARS;
}
