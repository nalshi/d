import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  Home,
  Printer,
  SearchCheck,
} from 'lucide-react';
import type { SubmitRegistrationResponse } from '../../services/publicApi';
import { formatDateTimeAr, formatDisplayPhone, formatGender } from '../../utils/formatters';

export function RegistrationSuccess({ data }: { data: SubmitRegistrationResponse }) {
  const [copied, setCopied] = useState(false);
  const { registration, success_title, success_message } = data;

  const copyRequestNumber = async () => {
    try {
      await navigator.clipboard.writeText(registration.request_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-3xl border border-emerald-200/80 bg-white p-6 sm:p-10 shadow-xl print-card gp-animate-in">
      <div className="text-center max-w-2xl mx-auto">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm">
          <CheckCircle2 className="h-11 w-11" />
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#10243A]">
          {success_title}
        </h2>

        <p className="mt-3 text-base leading-relaxed text-slate-600">
          {success_message}
        </p>

        {/* Request Number Box */}
        <div className="mt-8 rounded-2xl border border-[#18A6A6]/35 bg-gradient-to-br from-[#10243A] to-[#1769AA] p-6 text-white shadow-lg">
          <div className="text-xs font-medium text-teal-200 mb-1.5">رقم الطلب المرجعي الخاص بك</div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span
              className="font-mono text-2xl sm:text-3xl font-extrabold tracking-wider"
              dir="ltr"
            >
              {registration.request_number}
            </span>
            <button
              type="button"
              onClick={copyRequestNumber}
              className="no-print inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-bold transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#5EEAD4]" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>نسخ الرقم</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-2.5 text-xs text-slate-200">
            يرجى الاحتفاظ بهذا الرقم لاستخدامه عند متابعة حالة طلبك لاحقاً.
          </p>
        </div>
      </div>

      {/* Registration Summary */}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-[#F4F7FA]/80 p-6">
        <h3 className="font-display text-base font-bold text-[#10243A] mb-4">ملخص بيانات التسجيل</h3>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500 text-xs mb-0.5">مجال التدريب</dt>
            <dd className="font-bold text-[#1769AA]">{registration.training_field_name}</dd>
          </div>
          <div>
            <dt className="text-slate-500 text-xs mb-0.5">اسم المشارك الثلاثي</dt>
            <dd className="font-bold text-[#10243A]">{registration.full_name}</dd>
          </div>
          <div>
            <dt className="text-slate-500 text-xs mb-0.5">الجامعة والتخصص</dt>
            <dd className="font-medium text-[#10243A]">
              {registration.university} — {registration.major}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 text-xs mb-0.5">الجنس</dt>
            <dd className="font-medium text-[#10243A]">{formatGender(registration.gender)}</dd>
          </div>
          <div>
            <dt className="text-slate-500 text-xs mb-0.5">رقم الهاتف</dt>
            <dd className="font-medium text-[#10243A] inline-block" dir="ltr">
              {formatDisplayPhone(registration.phone)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 text-xs mb-0.5">تاريخ التسجيل</dt>
            <dd className="font-medium text-[#10243A]">
              {formatDateTimeAr(registration.created_at)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Actions */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 no-print">
        <Link
          to={`/track?request=${encodeURIComponent(registration.request_number)}`}
          className="inline-flex items-center gap-2 rounded-xl bg-[#18A6A6] px-6 py-3 text-sm font-bold text-white hover:bg-[#138f8f] transition-colors"
        >
          <SearchCheck className="h-4 w-4" />
          <span>متابعة حالة الطلب</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-[#10243A] hover:bg-slate-50 transition-colors"
        >
          <Printer className="h-4 w-4" />
          <span>طباعة الإيصال</span>
        </button>

        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <Home className="h-4 w-4" />
          <span>العودة للرئيسية</span>
        </Link>
      </div>
    </div>
  );
}
