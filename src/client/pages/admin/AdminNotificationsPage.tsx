import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Loader2,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AdminOutletContext } from '../../components/admin/AdminLayout';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { adminApi } from '../../services/adminApi';
import type { AdminNotification } from '../../types';
import {
  disableDeviceNotifications,
  enableDeviceAndBrowserNotifications,
  getBrowserPermission,
  getCurrentPushSubscription,
  isNotificationSupported,
  playNotificationChime,
  showDeviceNotification,
} from '../../utils/browserNotifications';
import { formatDateTimeAr, formatRelativeTimeAr } from '../../utils/formatters';

export function AdminNotificationsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const outletCtx = useOutletContext<AdminOutletContext | undefined>();

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const [permission, setPermission] = useState(() => getBrowserPermission());
  const [hasPushSub, setHasPushSub] = useState(false);
  const [devicesCount, setDevicesCount] = useState(0);
  const [pushLoading, setPushLoading] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return window.localStorage.getItem('gp_notif_sound') !== 'off';
    } catch {
      return true;
    }
  });

  const loadPushInfo = useCallback(async () => {
    setPermission(getBrowserPermission());
    const sub = await getCurrentPushSubscription();
    setHasPushSub(Boolean(sub));
    try {
      const status = await adminApi.getPushStatus();
      setDevicesCount(status.subscribedDevicesCount);
    } catch {
      // ignore if table not migrated yet
    }
  }, []);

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
    loadPushInfo();
  }, [loadNotifications, loadPushInfo]);

  const handleEnableDeviceNotifications = async () => {
    setPushLoading(true);
    try {
      const res = await enableDeviceAndBrowserNotifications();
      await loadPushInfo();
      if (res.mode === 'push') {
        showToast('تم تفعيل إشعارات الجهاز والمتصفح بنجاح (تعمل حتى بعد إغلاق التبويب)', 'success');
      } else if (res.mode === 'browser_only') {
        showToast('تم تفعيل إشعارات المتصفح الفورية بنجاح', 'success');
      } else if (res.mode === 'denied') {
        showToast(
          'الإشعارات محظورة من المتصفح. يرجى السماح بالإشعارات من أيقونة القفل في شريط العنوان.',
          'error'
        );
      } else {
        showToast('هذا المتصفح لا يدعم إشعارات النظام.', 'info');
      }
    } finally {
      setPushLoading(false);
    }
  };

  const handleDisableDeviceNotifications = async () => {
    setPushLoading(true);
    try {
      await disableDeviceNotifications();
      await loadPushInfo();
      showToast('تم إيقاف إشعارات الدفع لهذا الجهاز', 'info');
    } finally {
      setPushLoading(false);
    }
  };

  const handleTestNotification = async () => {
    setPushLoading(true);
    try {
      if (soundEnabled) playNotificationChime();
      if (hasPushSub) {
        const res = await adminApi.sendTestPush();
        if (res.sent > 0) {
          showToast('تم إرسال إشعار تجريبي إلى جهازك بنجاح', 'success');
          return;
        }
      }
      await showDeviceNotification({
        title: 'إشعار تجريبي — المنصة العالمية',
        body: 'الإشعارات مفعّلة بنجاح! ستصلك رسالة فورية عند تسجيل أي مشارك جديد.',
        url: '/admin/notifications',
        tag: `gp-test-${Date.now()}`,
        onNavigate: (url) => navigate(url),
      });
      showToast('تم عرض إشعار المتصفح التجريبي', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إرسال الإشعار التجريبي', 'error');
    } finally {
      setPushLoading(false);
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      window.localStorage.setItem('gp_notif_sound', next ? 'on' : 'off');
    } catch {
      // ignore
    }
    if (next) playNotificationChime();
  };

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

      {/* Browser / Device Notification Activation Card */}
      <div className="rounded-2xl border border-[#1769AA]/25 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              permission === 'granted'
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                : permission === 'denied'
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                : 'bg-[#1769AA]/12 text-[#1769AA] dark:text-sky-400'
            }`}
          >
            {permission === 'denied' ? (
              <BellOff className="h-6 w-6" />
            ) : (
              <BellRing className="h-6 w-6" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                إشعارات الجهاز والمتصفح
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                  permission === 'granted'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                    : permission === 'denied'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                {permission === 'granted'
                  ? hasPushSub
                    ? `مفعّلة (${devicesCount} جهاز)`
                    : 'مفعّلة في المتصفح'
                  : permission === 'denied'
                  ? 'محظورة من المتصفح'
                  : permission === 'unsupported'
                  ? 'غير مدعومة'
                  : 'غير مفعّلة'}
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {permission === 'granted'
                ? 'ستصلك رسالة إشعار على شاشة الجهاز والمتصفح فور قيام أي مشارك جديد بالتسجيل.'
                : permission === 'denied'
                ? 'لتلقي الإشعارات، افتح إعدادات الموقع من أيقونة القفل بجانب الرابط واسمح بالإشعارات ثم أعد المحاولة.'
                : 'فعّل الإشعارات لتصل طلبات التسجيل الجديدة كرسالة تنبيه مباشرة على هاتفك أو حاسوبك.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'كتم صوت التنبيه' : 'تفعيل صوت التنبيه'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-4 w-4 text-[#18A6A6]" />
                <span>الصوت يعمل</span>
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4 text-slate-400" />
                <span>الصوت مكتوم</span>
              </>
            )}
          </button>

          {isNotificationSupported() && permission !== 'granted' && (
            <button
              type="button"
              disabled={pushLoading}
              onClick={handleEnableDeviceNotifications}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#10243A] to-[#1769AA] px-4 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-60"
            >
              {pushLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BellRing className="h-4 w-4" />
              )}
              <span>تفعيل إشعارات الجهاز</span>
            </button>
          )}

          {permission === 'granted' && (
            <>
              {!hasPushSub && (
                <button
                  type="button"
                  disabled={pushLoading}
                  onClick={handleEnableDeviceNotifications}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1769AA] px-3.5 py-2.5 text-xs font-bold text-white"
                >
                  <span>ربط بالخلفية</span>
                </button>
              )}
              <button
                type="button"
                disabled={pushLoading}
                onClick={handleTestNotification}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#18A6A6] hover:bg-[#138f8f] px-3.5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {pushLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>إشعار تجريبي</span>
              </button>
              {hasPushSub && (
                <button
                  type="button"
                  disabled={pushLoading}
                  onClick={handleDisableDeviceNotifications}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 px-3 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <span>إيقاف</span>
                </button>
              )}
            </>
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
