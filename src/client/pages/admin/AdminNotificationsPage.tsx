import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Bell, Check, CheckCheck, Clock, ExternalLink } from 'lucide-react';
import type { AdminOutletContext } from '../../components/admin/AdminLayout';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { adminApi } from '../../services/adminApi';
import type { AdminNotification } from '../../types';
import { formatDateTimeAr, formatRelativeTimeAr } from '../../utils/formatters';

export function AdminNotificationsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const outletCtx = useOutletContext<AdminOutletContext | undefined>();

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getNotifications({ unread_only: filterUnread, limit: 40 });
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل الإشعارات', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterUnread, showToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const res = await adminApi.markNotificationRead(id);
      setUnreadCount(res.unreadCount);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
      outletCtx?.refreshNotifications();
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await adminApi.markAllNotificationsRead();
      setUnreadCount(res.unreadCount);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      outletCtx?.refreshNotifications();
      showToast('تم تحديد جميع الإشعارات كمقروءة', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث الإشعارات', 'error');
    }
  };

  const handleOpenRegistration = async (item: AdminNotification) => {
    if (item.is_read === 0) {
      await handleMarkRead(item.id);
    }
    navigate(`/admin/registrations/${item.registration_id}`);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            سجل الإشعارات
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            تنبيهات فورية بجميع طلبات التسجيل الجديدة ({unreadCount} غير مقروء)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setFilterUnread(false)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                !filterUnread
                  ? 'bg-[#10243A] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              الكل
            </button>
            <button
              type="button"
              onClick={() => setFilterUnread(true)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                filterUnread
                  ? 'bg-[#10243A] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              غير مقروء
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#18A6A6] hover:bg-[#138f8f] px-4 py-2.5 text-xs font-bold text-white"
            >
              <CheckCheck className="h-4 w-4" />
              <span>تحديد الكل كمقروء</span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : notifications.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
              <Bell className="h-7 w-7" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {filterUnread ? 'لا توجد إشعارات غير مقروءة' : 'لا توجد إشعارات حتى الآن'}
            </h3>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.map((item) => {
              const unread = item.is_read === 0;
              return (
                <div
                  key={item.id}
                  onClick={() => handleOpenRegistration(item)}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                    unread ? 'bg-sky-50/50 dark:bg-sky-950/20' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-1.5 h-3 w-3 rounded-full shrink-0 ${
                        unread ? 'bg-[#18A6A6]' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-slate-900 dark:text-white">
                          {item.participant_name}
                        </span>
                        <span className="rounded-md bg-[#1769AA]/10 text-[#1769AA] dark:text-sky-300 px-2 py-0.5 text-xs font-bold">
                          {item.training_field_name}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {item.message}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{formatRelativeTimeAr(item.created_at)}</span>
                        <span>•</span>
                        <span>{formatDateTimeAr(item.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {unread && (
                      <button
                        type="button"
                        onClick={(e) => handleMarkRead(item.id, e)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                      >
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>تحديد كمقروء</span>
                      </button>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1769AA] dark:text-sky-400">
                      <span>عرض</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
