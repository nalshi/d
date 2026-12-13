import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';

export function HeroSection() {
  const {
    data: { content, registration, fields, branding },
  } = usePlatform();

  const scrollToFields = () => {
    const el = document.querySelector('#fields');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-[#10243A] pt-28 pb-20 sm:pt-36 sm:pb-28 text-white"
      style={{ backgroundColor: 'var(--gp-primary)' }}
    >
      {/* Geometric backdrop */}
      <div className="absolute inset-0 gp-grid-pattern opacity-70 pointer-events-none" />
      <div
        className="absolute -top-32 -left-24 h-96 w-96 rounded-full blur-3xl opacity-25 pointer-events-none"
        style={{ backgroundColor: 'var(--gp-accent)' }}
      />
      <div
        className="absolute bottom-0 right-0 h-80 w-80 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ backgroundColor: 'var(--gp-secondary)' }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Text Column */}
          <div className="lg:col-span-7 space-y-7 gp-animate-in">
            {/* Dynamic Status Badge */}
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 backdrop-blur-md px-4 py-1.5 text-xs sm:text-sm font-medium">
              {registration.isOpen ? (
                <>
                  <span className="h-2.5 w-2.5 rounded-full bg-[#18A6A6] gp-pulse-soft" />
                  <span className="text-teal-200">
                    التسجيل مفتوح الآن — اختر مجالك التدريبي وقدم طلبك إلكترونياً
                  </span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 text-amber-300" />
                  <span className="text-amber-200">التسجيل مغلق مؤقتاً — يمكنك تصفح المجالات</span>
                </>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold leading-[1.24] tracking-tight text-white">
              {content.hero_title}
            </h1>

            <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-slate-200/90">
              {content.hero_subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={scrollToFields}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#18A6A6] px-7 py-4 text-base font-bold text-white shadow-lg shadow-[#18A6A6]/30 transition-all hover:bg-[#149191] hover:-translate-y-0.5 active:translate-y-0"
              >
                <Compass className="h-5 w-5" />
                <span>استكشف مجالات التدريب</span>
              </button>

              <Link
                to="/fields"
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl border border-white/25 bg-white/10 backdrop-blur-sm px-7 py-4 text-base font-bold text-white transition-all hover:bg-white/20 hover:-translate-y-0.5"
              >
                <span>سجل الآن</span>
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </div>

            {/* Key institutional highlights */}
            <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/10 max-w-xl">
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#5EEAD4]">
                  {fields.length > 0 ? fields.length : 12}+
                </div>
                <div className="text-xs sm:text-sm text-slate-300 mt-0.5">مجالاً تدريبياً</div>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  100%
                </div>
                <div className="text-xs sm:text-sm text-slate-300 mt-0.5">تسجيل رقمي متكامل</div>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-sky-300">
                  فوري
                </div>
                <div className="text-xs sm:text-sm text-slate-300 mt-0.5">رقم طلب ومتابعة</div>
              </div>
            </div>
          </div>

          {/* Bespoke Geometric Visual Column */}
          <div className="lg:col-span-5 gp-animate-in">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              <div className="relative rounded-3xl border border-white/15 bg-gradient-to-br from-white/12 to-white/5 backdrop-blur-xl p-6 sm:p-8 shadow-2xl">
                {/* Geometric SVG Network / Orbit Motif */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#18A6A6]" />
                    <span className="text-xs font-semibold tracking-wider text-teal-200 uppercase">
                      {branding.site_name_en}
                    </span>
                  </div>
                  <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs text-slate-200">
                    بوابة القبول والتدريب
                  </span>
                </div>

                <svg
                  viewBox="0 0 360 210"
                  className="w-full h-auto mb-6"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="gpArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#18A6A6" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.5" />
                    </linearGradient>
                  </defs>
                  {/* Orbital Rings */}
                  <circle cx="180" cy="105" r="82" stroke="url(#gpArcGrad)" strokeWidth="1.5" strokeDasharray="6 6" />
                  <circle cx="180" cy="105" r="52" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.5" />
                  {/* Connecting Path */}
                  <path
                    d="M52 145 C105 145, 118 65, 180 65 C242 65, 255 135, 308 82"
                    stroke="#18A6A6"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* Nodes */}
                  <circle cx="52" cy="145" r="9" fill="#1769AA" stroke="#FFFFFF" strokeWidth="2.5" />
                  <circle cx="180" cy="65" r="12" fill="#18A6A6" stroke="#FFFFFF" strokeWidth="3" />
                  <circle cx="308" cy="82" r="9" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2.5" />
                  {/* Central Hub */}
                  <rect x="148" y="88" width="64" height="36" rx="10" fill="#10243A" stroke="#5EEAD4" strokeWidth="1.5" />
                  <path d="M167 106 L176 114 L194 96" stroke="#5EEAD4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>

                {/* Institutional Feature Pills */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl bg-white/10 border border-white/10 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#18A6A6]/25 text-[#5EEAD4]">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">اختيار مباشر للمجال</div>
                        <div className="text-xs text-slate-300">انتقال فوري لاستمارة التسجيل</div>
                      </div>
                    </div>
                    <CheckCircle2 className="h-5 w-5 text-[#5EEAD4]" />
                  </div>

                  <div className="flex items-center justify-between rounded-2xl bg-white/10 border border-white/10 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1769AA]/35 text-sky-300">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">حفظ وتوثيق آمن</div>
                        <div className="text-xs text-slate-300">إصدار رقم طلب فريد لكل مشارك</div>
                      </div>
                    </div>
                    <CheckCircle2 className="h-5 w-5 text-sky-300" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Wave Divider */}
      <div className="absolute bottom-0 inset-x-0 overflow-hidden leading-none pointer-events-none">
        <svg viewBox="0 0 1440 48" className="w-full h-8 sm:h-12 fill-[#F4F7FA]" preserveAspectRatio="none">
          <path d="M0,48 L1440,48 L1440,12 C1120,48 320,0 0,32 Z" />
        </svg>
      </div>
    </section>
  );
}
