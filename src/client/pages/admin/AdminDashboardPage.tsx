import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Inbox,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Unlock,
  Users,
} from 'lucide-react';
import { DashboardCharts } from '../../components/admin/DashboardCharts';
import { StatCard } from '../../components/admin/StatCard';
import { Skeleton } from '../../components/common/Skeleton';
import { adminApi } from '../../services/adminApi';
import type { DashboardData } from '../../types';
import { formatDateTimeAr, getStatusMeta } from '../../utils/formatters';

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const res = await adminApi.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الإحصائيات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadDashboard();
    }, 20_000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-500/10 p-6 text-center">
        <p className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error || 'حدث خطأ أثناء تحميل البيانات'}
        </p>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-3 rounded-xl bg-[#1769AA] px-4 py-2 text-xs font-bold text-white"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  const { stats, registrationControl, charts, recentRegistrations } = data;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            لوحة الإحصائيات العامة
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            متابعة مباشرة ومؤشرات حقيقية للطلبات والمجالات التدريبية من قاعدة البيانات
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            <span>تحديث</span>
          </button>
          <Link
            to="/admin/registration-control"
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-colors ${
              registrationControl.isOpen
                ? 'bg-[#18A6A6] hover:bg-[#138f8f]'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {registrationControl.isOpen ? (
              <>
                <Unlock className="h-4 w-4" />
                <span>التسجيل مفتوح</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                <span>التسجيل مغلق</span>
              </>
            )}
          </Link>
        </div>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="إجمالي المسجلين"
          value={stats.totalRegistrations}
          subtitle={`${stats.pendingRegistrations} قيد المراجعة • ${stats.approvedRegistrations} مقبول`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          title="عدد المسجلين اليوم"
          value={stats.todayRegistrations}
          subtitle="الطلبات الواردة خلال اليوم"
          icon={CalendarDays}
          tone="blue"
        />
        <StatCard
          title="عدد المسجلين هذا الأسبوع"
          value={stats.weekRegistrations}
          subtitle="آخر 7 أيام"
          icon={TrendingUp}
          tone="teal"
        />
        <StatCard
          title="عدد مجالات التدريب"
          value={stats.totalFields}
          subtitle="إجمالي المجالات المعرفة في النظام"
          icon={Layers}
          tone="blue"
        />
        <StatCard
          title="المجالات النشطة"
          value={stats.activeFields}
          subtitle="متاحة حالياً لاختيار المشاركين"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="حالة التسجيل"
          value={registrationControl.isOpen ? 'مفتوح' : 'مغلق'}
          subtitle={
            registrationControl.isOpen
              ? 'النظام يستقبل طلبات التسجيل'
              : 'تم إيقاف استقبال الطلبات الجديدة'
          }
          icon={registrationControl.isOpen ? ShieldCheck : Lock}
          tone={registrationControl.isOpen ? 'emerald' : 'amber'}
        />
      </div>

      {/* Interactive Analytics Charts */}
      <DashboardCharts
        charts={charts}
        totalRegistrations={stats.totalRegistrations}
      />

      {/* Recent Registrations Table or Professional Empty State */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              أحدث طلبات التسجيل
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              آخر الطلبات المسجلة عبر المنصة
            </p>
          </div>
          <Link
            to="/admin/registrations"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769AA] dark:text-sky-400 hover:underline"
          >
            <span>عرض جميع المسجلين</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>

        {recentRegistrations.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
              <Inbox className="h-7 w-7" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-800 dark:text-white">
              لا توجد تسجيلات حتى الآن
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              بمجرد قيام المشاركين بالتسجيل عبر الصفحة الرئيسية ستظهر طلباتهم وإشعاراتهم هنا
              مباشرة.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5 font-bold">رقم الطلب</th>
                  <th className="px-6 py-3.5 font-bold">اسم المشارك</th>
                  <th className="px-6 py-3.5 font-bold">الجامعة</th>
                  <th className="px-6 py-3.5 font-bold">مجال التدريب</th>
                  <th className="px-6 py-3.5 font-bold">الحالة</th>
                  <th className="px-6 py-3.5 font-bold">التاريخ</th>
                  <th className="px-6 py-3.5 font-bold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentRegistrations.map((reg) => {
                  const statusMeta = getStatusMeta(reg.status);
                  return (
                    <tr
                      key={reg.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-6 py-4 font-mono text-xs font-bold text-[#1769AA] dark:text-sky-400" dir="ltr">
                        {reg.request_number}
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                        {reg.full_name}
                      </td>
                      <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                        {reg.university}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200">
                        {reg.training_field_name}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTimeAr(reg.created_at)}
                      </td>
                      <td className="px-6 py-4 text-left">
                        <Link
                          to={`/admin/registrations/${reg.id}`}
                          className="text-xs font-bold text-[#1769AA] dark:text-sky-400 hover:underline"
                        >
                          التفاصيل
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
