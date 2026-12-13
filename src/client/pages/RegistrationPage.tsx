import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { Skeleton } from '../components/common/Skeleton';
import { Footer } from '../components/landing/Footer';
import { Navbar } from '../components/landing/Navbar';
import { RegistrationForm } from '../components/registration/RegistrationForm';
import { RegistrationSteps } from '../components/registration/RegistrationSteps';
import { RegistrationSuccess } from '../components/registration/RegistrationSuccess';
import { usePlatform } from '../context/PlatformContext';
import { publicApi, type SubmitRegistrationResponse } from '../services/publicApi';
import type { RegistrationControlStatus, TrainingField } from '../types';
import { FieldIcon } from '../utils/icons';

export function RegistrationPage() {
  const { fieldId: paramFieldId } = useParams<{ fieldId?: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: bootstrapData } = usePlatform();

  const resolvedFieldId = paramFieldId || searchParams.get('field') || '';
  const stateField = (location.state as { field?: TrainingField } | null)?.field;

  const [field, setField] = useState<TrainingField | null>(() => {
    if (stateField && String(stateField.id) === String(resolvedFieldId)) {
      return stateField;
    }
    return null;
  });
  const [fieldActive, setFieldActive] = useState(true);
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationControlStatus>(
    bootstrapData.registration
  );
  const [loading, setLoading] = useState(Boolean(resolvedFieldId));
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<SubmitRegistrationResponse | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [resolvedFieldId, successData]);

  useEffect(() => {
    setRegistrationStatus(bootstrapData.registration);
  }, [bootstrapData.registration]);

  useEffect(() => {
    if (!resolvedFieldId) {
      setLoading(false);
      setField(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setSuccessData(null);

    publicApi
      .getField(resolvedFieldId)
      .then((res) => {
        if (cancelled) return;
        setField(res.field);
        setFieldActive(res.fieldActive);
        setRegistrationStatus(res.registration);
        try {
          sessionStorage.setItem('gp_selected_field', JSON.stringify(res.field));
        } catch {
          // ignore
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setField(null);
        setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المجال التدريبي');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resolvedFieldId]);

  const canRegister = Boolean(field && fieldActive && registrationStatus.isOpen);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <Navbar solid />

      {/* Top Institutional Header */}
      <section className="pt-28 pb-12 bg-gradient-to-br from-[#10243A] via-[#133354] to-[#1769AA] text-white no-print">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/#fields"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-200 hover:text-white mb-5 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة إلى مجالات التدريب</span>
          </Link>

          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            {field ? `التسجيل في مجال ${field.name}` : 'أهلاً بك في المنصة العالمية'}
          </h1>
          <p className="mt-2.5 text-base text-slate-200">
            {field
              ? 'أهلاً بك في المنصة العالمية — أكمل بياناتك للانضمام إلى مجال التدريب الذي اخترته.'
              : 'أكمل بياناتك للانضمام إلى مجال التدريب الذي اخترته.'}
          </p>
        </div>
      </section>

      <main className="flex-1 py-10 sm:py-12">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="space-y-6">
              <Skeleton className="h-28 w-full rounded-3xl" />
              <Skeleton className="h-96 w-full rounded-3xl" />
            </div>
          ) : !resolvedFieldId ? (
            /* No field selected yet: let visitor pick one cleanly */
            <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
              <h2 className="font-display text-2xl font-bold text-[#10243A] mb-2">
                اختر مجال التدريب أولاً
              </h2>
              <p className="text-sm text-slate-600 mb-6">
                يرجى اختيار المجال التدريبي الذي ترغب في الالتحاق به للانتقال إلى استمارة التسجيل.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {bootstrapData.fields.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(`/register/${item.id}`, { state: { field: item } })}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 text-right hover:border-[#1769AA] hover:bg-[#F4F7FA] transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1769AA]/10 text-[#1769AA]">
                        <FieldIcon name={item.icon_name} className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-display font-bold text-[#10243A]">{item.name}</div>
                        <div className="text-xs text-slate-500 line-clamp-1">
                          {item.short_description}
                        </div>
                      </div>
                    </div>
                    <ArrowLeft className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : error || !field ? (
            <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#10243A]">
                تعذر العثور على المجال التدريبي
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {error || 'المجال المطلوب غير موجود أو تم إزالته.'}
              </p>
              <Link
                to="/fields"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1769AA] px-6 py-3 text-sm font-bold text-white hover:bg-[#13568c]"
              >
                <span>تصفح المجالات المتاحة</span>
              </Link>
            </div>
          ) : successData ? (
            <>
              <RegistrationSteps currentStep={3} />
              <RegistrationSuccess data={successData} />
            </>
          ) : (
            <>
              <RegistrationSteps currentStep={2} />

              {/* Selected Field Summary Card */}
              <div className="mb-8 rounded-3xl border border-[#18A6A6]/35 bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#10243A] to-[#1769AA] text-white shadow-sm">
                    <FieldIcon name={field.icon_name} className="h-7 w-7 text-[#5EEAD4]" />
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18A6A6] mb-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>المجال المختار</span>
                    </div>
                    <h2 className="font-display text-xl font-extrabold text-[#10243A]">
                      المجال المختار: {field.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">{field.short_description}</p>
                  </div>
                </div>

                <Link
                  to="/fields"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F4F7FA] px-4 py-2.5 text-xs font-bold text-[#10243A] hover:border-[#1769AA] hover:text-[#1769AA] transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>تغيير المجال</span>
                </Link>
              </div>

              {/* Registration Closed or Inactive Field Guard */}
              {!canRegister ? (
                <div className="rounded-3xl border border-amber-200 bg-white p-8 sm:p-10 text-center shadow-sm">
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                    <Lock className="h-8 w-8" />
                  </div>
                  <h3 className="font-display text-2xl font-extrabold text-[#10243A]">
                    {!registrationStatus.isOpen
                      ? 'التسجيل مغلق حالياً'
                      : 'هذا المجال متوقف عن استقبال الطلبات حالياً'}
                  </h3>
                  <p className="mt-3 max-w-xl mx-auto text-sm sm:text-base leading-relaxed text-slate-600">
                    {!registrationStatus.isOpen
                      ? registrationStatus.closedMessage
                      : 'تم إيقاف استقبال الطلبات في هذا المجال مؤقتاً من قبل الإدارة. يمكنك استعراض المجالات الأخرى المتاحة.'}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <Link
                      to="/fields"
                      className="rounded-xl bg-[#10243A] px-6 py-3 text-sm font-bold text-white hover:bg-[#1769AA] transition-colors"
                    >
                      تصفح مجالات التدريب
                    </Link>
                    <Link
                      to="/"
                      className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      العودة للرئيسية
                    </Link>
                  </div>
                </div>
              ) : (
                <RegistrationForm field={field} onSuccess={setSuccessData} />
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
