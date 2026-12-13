import { usePlatform } from '../../context/PlatformContext';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  showTagline?: boolean;
  compact?: boolean;
}

export function BrandLogo({
  variant = 'light',
  showTagline = false,
  compact = false,
}: BrandLogoProps) {
  const {
    data: { branding },
  } = usePlatform();

  const isDarkBg = variant === 'dark';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {branding.logo_url ? (
        <img
          src={branding.logo_url}
          alt={branding.site_name_ar}
          className="h-11 w-11 rounded-xl object-contain bg-white/95 p-1 shadow-sm border border-slate-200/60"
        />
      ) : (
        <div
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-300 ${
            isDarkBg
              ? 'bg-white/10 border border-white/15'
              : 'bg-gradient-to-br from-[#10243A] via-[#13385C] to-[#1769AA] border border-[#1769AA]/20'
          }`}
        >
          <svg
            viewBox="0 0 48 48"
            className="h-7 w-7"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="24"
              cy="24"
              r="16"
              stroke={isDarkBg ? '#7DD3FC' : '#38BDF8'}
              strokeWidth="2"
              strokeOpacity="0.45"
            />
            <path
              d="M11 24C11 16.8203 16.8203 11 24 11C31.1797 11 37 16.8203 37 24"
              stroke="#18A6A6"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M16 29.5L22.5 23L26.5 27L34.5 18"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="34.5" cy="18" r="2.7" fill="#18A6A6" />
          </svg>
        </div>
      )}

      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={`font-display text-lg font-extrabold tracking-tight ${
              isDarkBg ? 'text-white' : 'text-[#10243A]'
            }`}
          >
            {branding.site_name_ar}
          </span>
          <span
            className={`text-[10px] font-semibold tracking-[0.2em] uppercase ${
              isDarkBg ? 'text-[#5EEAD4]' : 'text-[#1769AA]'
            }`}
          >
            {branding.site_name_en}
          </span>
          {showTagline && (
            <span
              className={`mt-0.5 text-xs ${
                isDarkBg ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {branding.tagline}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
