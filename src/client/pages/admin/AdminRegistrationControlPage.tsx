import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  Lock,
  Save,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { usePlatform } from '../../context/PlatformContext';
import { adminApi } from '../../services/adminApi';
import type { DuplicatePolicy } from '../../types';

export function AdminRegistrationControlPage() {
  const { showToast } = useToast();
  const { refresh: refreshPublicPlatform } = usePlatform();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [isOpen, setIsOpen] = useState(true);
  const [closedMessage, setClosedMessage] = useState('');
  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [duplicatePolicy, setDuplicatePolicy] =
    useState<DuplicatePolicy>('single_registration');
  const [effectiveStatus, setEffectiveStatus] = useState(true);

  const loadControl = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getRegistrationControl();
      setIsOpen(res.control.manualOpen);
      setEffectiveStatus(res.control.isOpen);
      setClosedMessage(res.control.closedMessage);
      setOpensAt(res.control.opensAt || '');
      setClosesAt(res.control.closesAt || '');
      setDuplicatePolicy(res.control.duplicatePolicy);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل إعدادات التسجيل', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadControl();
  }, [loadControl]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminApi.updateRegistrationControl({
        registration_open: isOpen,
        registration_closed_message: closedMessage.trim(),
        registration_opens_at: opensAt.trim(),
        registration_closes_at: closesAt.trim(),
        duplicate_policy: duplicatePolicy,
      });
      setEffectiveStatus(res.control.isOpen);
      showToast(
        res.control.isOpen
          ? 'تم حفظ الإعدادات: التسجيل مفتوح الآن'
          : 'تم حفظ الإعدادات: التسجيل مغلق الآن',
        'success'
      );
      await refreshPublicPlatform();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ التغييرات', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          التحكم بالتسجيل
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          التحكم الرئيسي بفتح وإغلاق باب التسجيل وتطبيق الإغلاق من جهة الخادم تلقائياً
        </p>
      </div>

      {/* Live Status Summary Card */}
      <div
        className={`rounded-2xl border p-6 flex flex-wrap items-center justify-between gap-4 ${
          effectiveStatus
            ? 'border-emerald-200 bg-emerald-50/80 dark:bg-emerald-500/10 dark:border-emerald-500/30'
            : 'border-amber-200 bg-amber-50/80 dark:bg-amber-500/10 dark:border-amber-500/30'
        }`}
      >
        <div className="flex items-center gap-4">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
              effectiveStatus
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-600 text-white'
            }`}
          >
            {effectiveStatus ? <Unlock className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
          </div>
          <div>
            <div className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              الحالة الفعلية الآن: {effectiveStatus ? 'التسجيل مفتوح' : 'التسجيل مغلق'}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              {effectiveStatus
                ? 'يمكن للمستخدمين اختيار المجالات وإرسال طلبات التسجيل الجديدة.'
                : 'تم حظر إرسال الطلبات الجديدة في الواجهة والخادم مع بقاء تصفح الموقع متاحاً.'}
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6"
      >
        {/* Master Switch */}
        <div>
          <label className="block text-sm font-bold text-slate-900 dark:text-white mb-3">
            حالة التسجيل الرئيسية
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-right transition-all ${
                isOpen
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/15 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <CheckCircle2
                className={`h-6 w-6 shrink-0 ${isOpen ? 'text-emerald-600' : 'text-slate-400'}`}
              />
              <div>
                <div className="font-display font-bold text-slate-900 dark:text-white">مفتوح</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  استقبال طلبات تسجيل جديدة
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-right transition-all ${
                !isOpen
                  ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-500/15 ring-2 ring-amber-500/20'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <ShieldAlert
                className={`h-6 w-6 shrink-0 ${!isOpen ? 'text-amber-600' : 'text-slate-400'}`}
              />
              <div>
                <div className="font-display font-bold text-slate-900 dark:text-white">مغلق</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  منع إرسال الطلبات وعرض رسالة الإغلاق
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Closure Message */}
        <div>
          <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
            رسالة إغلاق التسجيل
          </label>
          <textarea
            rows={3}
            required
            value={closedMessage}
            onChange={(e) => setClosedMessage(e.target.value)}
            placeholder="اكتب الرسالة التي ستظهر للمستخدمين عند إغلاق التسجيل..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-4 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
          />
        </div>

        {/* Schedule Window (Optional) */}
        <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <CalendarClock className="h-4 w-4 text-[#1769AA]" />
            <span>الجدولة الزمنية التلقائية (اختياري)</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            يمكنك تحديد تاريخ فتح وإغلاق التسجيل تلقائياً أو تركهما فارغين للتحكم اليدوي المباشر.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                تاريخ ووقت فتح التسجيل
              </label>
              <input
                type="datetime-local"
                dir="ltr"
                value={opensAt}
                onChange={(e) => setOpensAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                تاريخ ووقت إغلاق التسجيل
              </label>
              <input
                type="datetime-local"
                dir="ltr"
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Duplicate Policy */}
        <div>
          <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
            سياسة منع التسجيل المكرر (حسب رقم الهاتف)
          </label>
          <select
            value={duplicatePolicy}
            onChange={(e) => setDuplicatePolicy(e.target.value as DuplicatePolicy)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
          >
            <option value="single_registration">
              منع التسجيل المكرر على مستوى المنصة بالكامل (طلب واحد لكل رقم هاتف)
            </option>
            <option value="one_per_field">
              السماح بالتسجيل في أكثر من مجال مع منع التكرار في نفس المجال
            </option>
          </select>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#10243A] to-[#1769AA] px-7 py-3.5 text-sm font-bold text-white shadow-md hover:brightness-110 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>حفظ إعدادات التسجيل</span>
          </button>
        </div>
      </form>
    </div>
  );
}
