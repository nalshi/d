import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Search, Sparkles } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import type { TrainingField } from '../../types';
import { FieldIcon } from '../../utils/icons';
import { RevealOnScroll } from '../common/RevealOnScroll';
import { FieldsGridSkeleton } from '../common/Skeleton';

export function FieldsSection({ showAllLink = true }: { showAllLink?: boolean }) {
  const {
    data: { fields, registration },
    loading,
  } = usePlatform();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredFields = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return fields;
    return fields.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.short_description.toLowerCase().includes(q)
    );
  }, [fields, searchTerm]);

  const handleSelectField = (field: TrainingField) => {
    try {
      sessionStorage.setItem('gp_selected_field', JSON.stringify(field));
    } catch {
      // ignore sessionStorage limitations
    }
    navigate(`/register/${field.id}`, { state: { field } });
  };

  return (
    <section id="fields" className="py-20 sm:py-24 bg-white relative">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#18A6A6]/12 px-4 py-1.5 text-xs font-bold text-[#10243A]">
                <Sparkles className="h-3.5 w-3.5 text-[#18A6A6]" />
                <span>المسارات المتخصصة</span>
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#10243A]">
                مجالات التدريب
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                اختر المجال التدريبي الذي يوافق طموحاتك المهنية للانتقال مباشرة إلى استمارة
                التسجيل الخاصة به.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
              <div className="relative min-w-[240px]">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ابحث عن مجال تدريبي..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F4F7FA] pr-10 pl-4 py-2.5 text-sm text-[#10243A] placeholder:text-slate-400 focus:border-[#1769AA] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769AA]/15 transition-all"
                />
              </div>
              {showAllLink && (
                <Link
                  to="/fields"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#10243A] hover:border-[#1769AA] hover:text-[#1769AA] transition-colors"
                >
                  <span>عرض الكل</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </RevealOnScroll>

        {/* Closure Alert Banner when registration is globally closed */}
        {!loading && !registration.isOpen && (
          <div className="mb-8 rounded-2xl border border-amber-200 bg-amber-50/90 p-5 flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-amber-900">
                التسجيل مغلق حالياً
              </h3>
              <p className="mt-1 text-sm text-amber-800 leading-relaxed">
                {registration.closedMessage}
              </p>
            </div>
          </div>
        )}

        {loading ? (
          <FieldsGridSkeleton count={6} />
        ) : filteredFields.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-[#F4F7FA] py-16 px-6 text-center">
            <p className="font-display text-lg font-bold text-[#10243A]">
              {searchTerm
                ? 'لا توجد مجالات تدريبية مطابقة لبحثك'
                : 'لا توجد مجالات تدريبية متاحة حالياً'}
            </p>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="mt-4 rounded-xl bg-[#1769AA] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#13568c]"
              >
                عرض جميع المجالات
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFields.map((field, index) => {
              const isAvailable = registration.isOpen && field.is_active === 1;
              return (
                <RevealOnScroll key={field.id} delayMs={Math.min(index * 45, 260)}>
                  <article
                    className={`group flex h-full flex-col justify-between rounded-3xl border bg-white p-6 transition-all duration-300 ${
                      isAvailable
                        ? 'border-slate-200/90 shadow-sm hover:-translate-y-1.5 hover:shadow-xl hover:border-[#1769AA]/40 cursor-pointer'
                        : 'border-slate-200/70 bg-slate-50/70 opacity-90'
                    }`}
                    onClick={() => {
                      if (isAvailable) handleSelectField(field);
                    }}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-5">
                        {field.image_url ? (
                          <img
                            src={field.image_url}
                            alt={field.name}
                            loading="lazy"
                            className="h-14 w-14 rounded-2xl object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#10243A]/5 via-[#1769AA]/10 to-[#18A6A6]/15 text-[#1769AA] border border-[#1769AA]/15 transition-all duration-300 group-hover:from-[#10243A] group-hover:to-[#1769AA] group-hover:text-white">
                            <FieldIcon name={field.icon_name} className="h-7 w-7" />
                          </div>
                        )}

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isAvailable ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {isAvailable ? 'متاح' : 'مغلق'}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-bold text-[#10243A] group-hover:text-[#1769AA] transition-colors">
                        {field.name}
                      </h3>

                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600 line-clamp-3">
                        {field.short_description}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={!isAvailable}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isAvailable) handleSelectField(field);
                        }}
                        className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-all ${
                          isAvailable
                            ? 'bg-[#10243A] text-white group-hover:bg-[#1769AA] shadow-sm'
                            : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isAvailable ? (
                          <>
                            <span>اختر هذا المجال</span>
                            <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4" />
                            <span>التسجيل مغلق حالياً</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                </RevealOnScroll>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
