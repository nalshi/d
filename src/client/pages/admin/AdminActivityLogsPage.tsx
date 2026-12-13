import { useCallback, useEffect, useState } from 'react';
import { Activity, Clock, Search, Shield } from 'lucide-react';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { adminApi } from '../../services/adminApi';
import type { ActivityLogItem } from '../../types';
import { formatDateTimeAr } from '../../utils/formatters';

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  login: { label: 'تسجيل دخول', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  logout: { label: 'تسجيل خروج', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  field_created: { label: 'إضافة مجال', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  field_updated: { label: 'تعديل مجال', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  field_toggled: { label: 'تفعيل/إيقاف مجال', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  field_deleted: { label: 'حذف مجال', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  registration_opened: { label: 'فتح التسجيل', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  registration_closed: { label: 'إغلاق التسجيل', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  registration_updated: { label: 'تعديل مشارك', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  registration_deleted: { label: 'حذف مشارك', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  settings_updated: { label: 'تحديث الإعدادات', color: 'bg-teal-50 text-teal-700 border-teal-200' },
  faq_created: { label: 'إضافة سؤال شائع', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  faq_updated: { label: 'تعديل سؤال شائع', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  faq_deleted: { label: 'حذف سؤال شائع', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  password_changed: { label: 'تغيير كلمة المرور', color: 'bg-purple-50 text-purple-700 border-purple-200' },
};

export function AdminActivityLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionType, setActionType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getActivityLogs({
        action_type: actionType || undefined,
        search: search.trim() || undefined,
        page,
      });
      setLogs(res.logs);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل سجل العمليات', 'error');
    } finally {
      setLoading(false);
    }
  }, [actionType, search, page, showToast]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 200);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          سجل العمليات الإدارية
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          توثيق كامل لجميع الحركات والتغييرات التي ينفذها مديرو النظام
        </p>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="بحث في الوصف أو اسم المسؤول..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 pr-10 pl-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
          />
        </div>

        <select
          value={actionType}
          onChange={(e) => {
            setActionType(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
        >
          <option value="">جميع أنواع العمليات</option>
          {Object.entries(ACTION_LABELS).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        {loading ? (
          <TableSkeleton rows={7} />
        ) : logs.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Activity className="h-10 w-10 mx-auto text-slate-300 mb-3" />
            <p className="font-bold text-slate-700 dark:text-slate-300">
              لا توجد عمليات مسجلة مطابقة للبحث
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => {
                const badge = ACTION_LABELS[log.action_type] || {
                  label: log.action_type,
                  color: 'bg-slate-100 text-slate-700 border-slate-200',
                };
                return (
                  <div
                    key={log.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                          <Shield className="h-3.5 w-3.5 text-[#1769AA]" />
                          {log.admin_name}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        {log.description}
                      </p>
                    </div>

                    <div className="text-xs text-slate-400 flex items-center gap-2 shrink-0">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{formatDateTimeAr(log.created_at)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500">
                  صفحة {page} من {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold disabled:opacity-40"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold disabled:opacity-40"
                  >
                    التالي
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
