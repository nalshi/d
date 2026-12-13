import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  CheckCircle2,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  Send,
  User,
} from 'lucide-react';
import { ApiError } from '../../services/api';
import { publicApi, type SubmitRegistrationResponse } from '../../services/publicApi';
import type { TrainingField } from '../../types';
import {
  extractYemenLocalPhone,
  formatYemenPhoneFull,
  validateRegistrationForm,
  type RegistrationFormInput,
} from '../../utils/validation';

interface RegistrationFormProps {
  field: TrainingField;
  onSuccess: (response: SubmitRegistrationResponse) => void;
}

export function RegistrationForm({ field, onSuccess }: RegistrationFormProps) {
  const [values, setValues] = useState<RegistrationFormInput>({
    full_name: '',
    university: '',
    gender: '',
    major: '',
    phone: '',
    email: '',
    bio: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setFieldValue = <K extends keyof RegistrationFormInput>(
    key: K,
    val: RegistrationFormInput[K]
  ) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
    if (submitError) setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const validationErrors = validateRegistrationForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError('يرجى استكمال وتصحيح الحقول المحددة قبل إرسال الطلب.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await publicApi.submitRegistration({
        training_field_id: field.id,
        full_name: values.full_name.trim(),
        university: values.university.trim(),
        gender: values.gender as 'male' | 'female',
        major: values.major.trim(),
        phone: formatYemenPhoneFull(values.phone),
        email: values.email.trim() || undefined,
        bio: values.bio.trim() || undefined,
      });
      onSuccess(response);
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
        if (err.fieldErrors) {
          setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
        }
      } else {
        setSubmitError('حدث خطأ أثناء إرسال الطلب، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {submitError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3 text-rose-800 gp-animate-in"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600" />
          <div className="text-sm font-medium leading-relaxed">{submitError}</div>
        </div>
      )}

      {/* Group 1: Selected Training Field (Auto-filled) */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#18A6A6]/15 text-[#18A6A6]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#10243A]">
              بيانات المسار التدريبي
            </h3>
            <p className="text-xs text-slate-500">تم تعبئة مجال التدريب تلقائياً بناءً على اختيارك</p>
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-training-field"
            className="block text-sm font-bold text-[#10243A] mb-2"
          >
            مجال التدريب <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              id="reg-training-field"
              type="text"
              readOnly
              value={field.name}
              className="w-full rounded-xl border border-[#18A6A6]/40 bg-[#F4F7FA] px-4 py-3.5 text-sm font-bold text-[#10243A] focus:outline-none cursor-default"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg bg-[#18A6A6]/15 px-2.5 py-1 text-xs font-bold text-[#0f766e]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              مختار تلقائياً
            </span>
          </div>
        </div>
      </div>

      {/* Group 2: Personal & Contact Data */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1769AA]/10 text-[#1769AA]">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#10243A]">
              البيانات الشخصية والتواصل
            </h3>
            <p className="text-xs text-slate-500">الحقول المميزة بـ (*) مطلوبة لإتمام التسجيل</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Full Name (3+ parts) */}
          <div className="md:col-span-2">
            <label htmlFor="reg-full-name" className="block text-sm font-bold text-[#10243A] mb-2">
              اسم المشارك الثلاثي <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                id="reg-full-name"
                type="text"
                required
                value={values.full_name}
                onChange={(e) => setFieldValue('full_name', e.target.value)}
                placeholder="مثال: أحمد محمد علي"
                className={`w-full rounded-xl border bg-white pr-10 pl-4 py-3.5 text-sm text-[#10243A] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.full_name
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-[#1769AA] focus:ring-[#1769AA]/15'
                }`}
              />
            </div>
            {errors.full_name && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.full_name}</p>
            )}
          </div>

          {/* Gender */}
          <div>
            <span className="block text-sm font-bold text-[#10243A] mb-2">
              الجنس <span className="text-rose-500">*</span>
            </span>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { value: 'male', label: 'ذكر' },
                  { value: 'female', label: 'أنثى' },
                ] as const
              ).map((option) => {
                const selected = values.gender === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border py-3.5 px-4 text-sm font-bold transition-all ${
                      selected
                        ? 'border-[#1769AA] bg-[#1769AA]/8 text-[#1769AA] ring-2 ring-[#1769AA]/15'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="gender"
                      value={option.value}
                      checked={selected}
                      onChange={() => setFieldValue('gender', option.value)}
                      className="sr-only"
                    />
                    <span
                      className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                        selected ? 'border-[#1769AA]' : 'border-slate-300'
                      }`}
                    >
                      {selected && <span className="h-2 w-2 rounded-full bg-[#1769AA]" />}
                    </span>
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
            {errors.gender && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.gender}</p>
            )}
          </div>

          {/* Yemen Phone (+967) */}
          <div>
            <label htmlFor="reg-phone" className="block text-sm font-bold text-[#10243A] mb-2">
              رقم المشارك <span className="text-rose-500">*</span>
            </label>
            <div
              dir="ltr"
              className={`flex items-stretch rounded-xl border bg-white overflow-hidden focus-within:ring-2 transition-all ${
                errors.phone
                  ? 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/15'
                  : 'border-slate-200 focus-within:border-[#1769AA] focus-within:ring-[#1769AA]/15'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 bg-[#F4F7FA] px-3.5 text-sm font-bold text-[#10243A] border-r border-slate-200 select-none">
                <Phone className="h-4 w-4 text-[#1769AA]" />
                <span>+967</span>
              </span>
              <input
                id="reg-phone"
                type="tel"
                inputMode="numeric"
                required
                value={values.phone}
                onChange={(e) => setFieldValue('phone', extractYemenLocalPhone(e.target.value))}
                placeholder="771234567"
                maxLength={14}
                className="w-full px-3.5 py-3.5 text-sm font-medium text-[#10243A] placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              أدخل 9 أرقام تبدأ بـ 7 (مثال: 771234567)
            </p>
            {errors.phone && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.phone}</p>
            )}
          </div>

          {/* Email (Optional) */}
          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="reg-email" className="text-sm font-bold text-[#10243A]">
                البريد الإلكتروني
              </label>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                اختياري
              </span>
            </div>
            <div className="relative">
              <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                id="reg-email"
                type="email"
                dir="ltr"
                value={values.email}
                onChange={(e) => setFieldValue('email', e.target.value)}
                placeholder="name@example.com"
                className={`w-full rounded-xl border bg-white pr-10 pl-4 py-3.5 text-sm text-right text-[#10243A] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.email
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-[#1769AA] focus:ring-[#1769AA]/15'
                }`}
              />
            </div>
            {errors.email && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.email}</p>
            )}
          </div>
        </div>
      </div>

      {/* Group 3: Academic Info */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10243A]/8 text-[#10243A]">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#10243A]">البيانات الأكاديمية</h3>
            <p className="text-xs text-slate-500">معلومات الجامعة والتخصص الدراسي الحالي</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="reg-university"
              className="block text-sm font-bold text-[#10243A] mb-2"
            >
              اسم الجامعة <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                id="reg-university"
                type="text"
                required
                value={values.university}
                onChange={(e) => setFieldValue('university', e.target.value)}
                placeholder="مثال: جامعة صنعاء"
                className={`w-full rounded-xl border bg-white pr-10 pl-4 py-3.5 text-sm text-[#10243A] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.university
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-[#1769AA] focus:ring-[#1769AA]/15'
                }`}
              />
            </div>
            {errors.university && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.university}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-major" className="block text-sm font-bold text-[#10243A] mb-2">
              التخصص <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <GraduationCap className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                id="reg-major"
                type="text"
                required
                value={values.major}
                onChange={(e) => setFieldValue('major', e.target.value)}
                placeholder="مثال: علوم الحاسوب"
                className={`w-full rounded-xl border bg-white pr-10 pl-4 py-3.5 text-sm text-[#10243A] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.major
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-[#1769AA] focus:ring-[#1769AA]/15'
                }`}
              />
            </div>
            {errors.major && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.major}</p>
            )}
          </div>
        </div>
      </div>

      {/* Group 4: Self Description */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#18A6A6]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#10243A]">نبذة تعريفية</h3>
              <p className="text-xs text-slate-500">
                تساعدنا على التعرف على مهاراتك واهتماماتك التدريبية
              </p>
            </div>
          </div>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
            اختياري
          </span>
        </div>

        <div>
          <label htmlFor="reg-bio" className="block text-sm font-bold text-[#10243A] mb-2">
            اكتب وصفاً عن نفسك
          </label>
          <textarea
            id="reg-bio"
            rows={4}
            maxLength={2000}
            value={values.bio}
            onChange={(e) => setFieldValue('bio', e.target.value)}
            placeholder="حدثنا باختصار عن خبراتك، مهاراتك، وما تتطلع لاكتسابه من هذا المجال التدريبي..."
            className="w-full rounded-xl border border-slate-200 bg-white p-4 text-sm text-[#10243A] placeholder:text-slate-400 focus:border-[#1769AA] focus:outline-none focus:ring-2 focus:ring-[#1769AA]/15 transition-all resize-y"
          />
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>{errors.bio ? <span className="text-rose-600">{errors.bio}</span> : ' '}</span>
            <span>{values.bio.length} / 2000</span>
          </div>
        </div>
      </div>

      {/* Submit Action */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <p className="text-xs text-slate-500">
          بإرسال هذا الطلب فإنك توافق على سياسة الخصوصية وشروط الاستخدام الخاصة بالمنصة.
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto min-w-[240px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-l from-[#10243A] to-[#1769AA] px-8 py-4 text-base font-bold text-white shadow-lg shadow-[#10243A]/20 transition-all hover:brightness-110 disabled:opacity-65 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>جاري إرسال الطلب...</span>
            </>
          ) : (
            <>
              <Send className="h-5 w-5" />
              <span>إرسال طلب التسجيل</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
