import { getPlatformSettings } from './settings';

export interface SocialMetaMetadata {
  title: string;
  description: string;
  siteName: string;
  url: string;
  imageUrl: string;
  imageAlt: string;
  robots?: string;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function resolveRouteSocialMeta(
  db: D1Database,
  requestUrl: string
): Promise<SocialMetaMetadata> {
  const url = new URL(requestUrl);
  const origin = url.origin;
  const pathname = url.pathname || '/';

  let siteNameAr = 'منصة العالمية';
  let siteNameEn = 'GLOBAL PLATFORM';
  let tagline = 'نصنع الفرص، ونبني المستقبل.';
  let siteDesc =
    'منصة العالمية للتدريب والتسجيل — اكتشف مجالات التدريب المتنوعة وسجل في المسار الذي يناسب طموحاتك.';

  try {
    const settings = await getPlatformSettings(db);
    // Keep "منصة العالمية" as concise WhatsApp share brand name unless admin customized away from initial default
    const rawName = (settings.site_name_ar || '').trim();
    if (rawName && rawName !== 'المنصة العالمية') {
      siteNameAr = rawName;
    }
    if (settings.site_name_en?.trim()) {
      siteNameEn = settings.site_name_en.trim();
    }
    if (settings.tagline?.trim()) {
      tagline = settings.tagline.trim();
    }
    if (settings.site_description?.trim()) {
      siteDesc = `${tagline} ${settings.site_description.trim()}`;
    }
  } catch {
    // gracefully fall back to defaults if DB temporarily unavailable
  }

  let title = `${siteNameAr} | ${siteNameEn}`;
  let description = siteDesc;
  let robots: string | undefined;

  if (pathname === '/fields') {
    title = `مجالات التدريب | ${siteNameAr}`;
    description = `استكشف كافة المجالات التدريبية المتاحة في ${siteNameAr} واختر التخصص المناسب لطموحاتك.`;
  } else if (pathname === '/track') {
    title = `متابعة حالة الطلب | ${siteNameAr}`;
    description = `استعلم عن حالة طلب التسجيل الخاص بك في ${siteNameAr} عبر رقم الطلب ورقم الهاتف.`;
  } else if (pathname === '/privacy') {
    title = `سياسة الخصوصية | ${siteNameAr}`;
  } else if (pathname === '/terms') {
    title = `شروط الاستخدام | ${siteNameAr}`;
  } else if (pathname.startsWith('/admin')) {
    title = `لوحة الإدارة | ${siteNameAr}`;
    description = `بوابة الإدارة لمتابعة التسجيلات والمجالات التدريبية في ${siteNameAr}.`;
    robots = 'noindex, nofollow';
  } else {
    const regMatch = pathname.match(/^\/register\/(\d+)$/);
    if (regMatch) {
      const fieldId = Number(regMatch[1]);
      if (Number.isInteger(fieldId) && fieldId > 0) {
        try {
          const field = await db
            .prepare('SELECT name, short_description FROM training_fields WHERE id = ?')
            .bind(fieldId)
            .first<{ name: string; short_description: string }>();
          if (field) {
            title = `التسجيل في مجال ${field.name} | ${siteNameAr}`;
            description = field.short_description?.trim()
              ? `${field.short_description.trim()} — سجل الآن في ${siteNameAr}.`
              : `أكمل استمارة التسجيل في مجال ${field.name} عبر ${siteNameAr}.`;
          }
        } catch {
          // ignore lookup failure
        }
      }
    } else if (pathname === '/register') {
      title = `استمارة التسجيل | ${siteNameAr}`;
    }
  }

  return {
    title,
    description,
    siteName: siteNameAr,
    url: `${origin}${pathname}`,
    imageUrl: `${origin}/og-image.png`,
    imageAlt: `${siteNameAr} — ${siteNameEn}`,
    robots,
  };
}

export function injectSocialMetaHtml(html: string, meta: SocialMetaMetadata): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeSiteName = escapeHtmlAttr(meta.siteName);
  const safeUrl = escapeHtmlAttr(meta.url);
  const safeImage = escapeHtmlAttr(meta.imageUrl);
  const safeImageAlt = escapeHtmlAttr(meta.imageAlt);
  const isHttps = meta.imageUrl.startsWith('https://');

  const socialBlock = [
    '<!-- GP_SOCIAL_META_START -->',
    `    <meta name="description" content="${safeDesc}" />`,
    ...(meta.robots
      ? [`    <meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />`]
      : [`    <link rel="canonical" href="${safeUrl}" />`]),
    '    <meta property="og:type" content="website" />',
    '    <meta property="og:locale" content="ar_AR" />',
    `    <meta property="og:site_name" content="${safeSiteName}" />`,
    `    <meta property="og:title" content="${safeTitle}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
    `    <meta property="og:url" content="${safeUrl}" />`,
    `    <meta property="og:image" content="${safeImage}" />`,
    ...(isHttps ? [`    <meta property="og:image:secure_url" content="${safeImage}" />`] : []),
    '    <meta property="og:image:type" content="image/png" />',
    '    <meta property="og:image:width" content="1200" />',
    '    <meta property="og:image:height" content="630" />',
    `    <meta property="og:image:alt" content="${safeImageAlt}" />`,
    '    <meta name="twitter:card" content="summary_large_image" />',
    `    <meta name="twitter:title" content="${safeTitle}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
    `    <meta name="twitter:image" content="${safeImage}" />`,
    '    <!-- GP_SOCIAL_META_END -->',
  ].join('\n');

  let updated = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

  if (
    updated.includes('<!-- GP_SOCIAL_META_START -->') &&
    updated.includes('<!-- GP_SOCIAL_META_END -->')
  ) {
    updated = updated.replace(
      /<!-- GP_SOCIAL_META_START -->[\s\S]*?<!-- GP_SOCIAL_META_END -->/,
      socialBlock
    );
  } else {
    updated = updated.replace('</head>', `    ${socialBlock}\n  </head>`);
  }

  return updated;
}
