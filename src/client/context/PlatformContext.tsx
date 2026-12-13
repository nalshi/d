import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { publicApi } from '../services/publicApi';
import type { BootstrapData } from '../types';

const FALLBACK_BOOTSTRAP: BootstrapData = {
  branding: {
    site_name_ar: 'المنصة العالمية',
    site_name_en: 'GLOBAL PLATFORM',
    tagline: 'نصنع الفرص، ونبني المستقبل.',
    site_description:
      'منصة رقمية متخصصة في عرض مجالات التدريب واستقبال طلبات تسجيل المشاركين لإعداد كوادر مؤهلة لسوق العمل.',
    logo_url: '',
  },
  theme: {
    primary_color: '#10243A',
    secondary_color: '#1769AA',
    accent_color: '#18A6A6',
  },
  content: {
    hero_title: 'مستقبلك يبدأ بخطوة.. وخطوتك تبدأ من هنا',
    hero_subtitle:
      'اكتشف فرصك، اختر مجال التدريب الذي يناسب طموحاتك، وانضم إلى تجربة تطويرية تمنحك المعرفة والمهارات اللازمة لصناعة مستقبلك المهني.',
    about_title: 'من نحن؟',
    about_description:
      'المنصة العالمية مساحة رقمية تهدف إلى ربط الطموحات بالفرص، من خلال إتاحة مجالات تدريب متنوعة تساعد المشاركين على اكتساب الخبرات وتطوير المهارات والاستعداد لسوق العمل.',
    about_pillars: [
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
    ],
    registration_success_title: 'تم استلام طلب تسجيلك بنجاح!',
    registration_success_message:
      'شكراً لانضمامك إلى المنصة العالمية. تم تسجيل بياناتك بنجاح، ونتمنى لك تجربة تدريبية مثمرة.',
  },
  contact: {
    contact_email: 'info@globalplatform.org',
    contact_phone: '+967 1 000 000',
    contact_address: 'صنعاء - الجمهورية اليمنية',
  },
  registration: {
    isOpen: true,
    manualOpen: true,
    reason: 'open',
    closedMessage: 'عذراً، التسجيل مغلق حالياً.',
    opensAt: '',
    closesAt: '',
    duplicatePolicy: 'single_registration',
  },
  fields: [],
  faqs: [],
};

interface PlatformContextValue {
  data: BootstrapData;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const PlatformContext = createContext<PlatformContextValue>({
  data: FALLBACK_BOOTSTRAP,
  loading: true,
  error: null,
  refresh: async () => {},
});

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<BootstrapData>(FALLBACK_BOOTSTRAP);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyThemeVars = (theme: BootstrapData['theme']) => {
    const root = document.documentElement;
    root.style.setProperty('--gp-primary', theme.primary_color || '#10243A');
    root.style.setProperty('--gp-secondary', theme.secondary_color || '#1769AA');
    root.style.setProperty('--gp-accent', theme.accent_color || '#18A6A6');
  };

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const res = await publicApi.getBootstrap();
      setData(res);
      applyThemeVars(res.theme);
      document.title = `${res.branding.site_name_ar} | ${res.branding.site_name_en}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المنصة');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <PlatformContext.Provider value={{ data, loading, error, refresh }}>
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  return useContext(PlatformContext);
}
