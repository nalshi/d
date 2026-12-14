import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Flame,
  KeyRound,
  Loader2,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AdminOutletContext } from '../../components/admin/AdminLayout';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { adminApi } from '../../services/adminApi';
import type { AdminNotification } from '../../types';
import {
  disableDeviceNotifications,
  enableDeviceAndBrowserNotifications,
  getBrowserPermission,
  getCurrentPushSubscription,
  getStoredFcmToken,
  isNotificationSupported,
  parseFirebaseWebConfigSnippet,
  playNotificationChime,
  showDeviceNotification,
} from '../../utils/browserNotifications';
import { formatDateTimeAr, formatRelativeTimeAr } from '../../utils/formatters';

export function AdminNotificationsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const outletCtx = useOutletContext<AdminOutletContext | undefined>();
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const refreshNotificationsRef = useRef(outletCtx?.refreshNotifications);
  refreshNotificationsRef.current = outletCtx?.refreshNotifications;

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const [permission, setPermission] = useState(() => getBrowserPermission());
  const [hasPushSub, setHasPushSub] = useState(false);
  const [hasFcmToken, setHasFcmToken] = useState(false);
  const [devicesCount, setDevicesCount] = useState(0);
  const [fcmTokensCount, setFcmTokensCount] = useState(0);
  const [fcmEnabled, setFcmEnabled] = useState(false);
  const [fcmServerConfigured, setFcmServerConfigured] = useState(false);
  const [fcmSource, setFcmSource] = useState<'env' | 'database' | 'none'>('none');
  const [maskedClientEmail, setMaskedClientEmail] = useState('');
  const [migrationsReady, setMigrationsReady] = useState<{ webPush: boolean; fcm: boolean } | null>(
    null
  );
  const [pushLoading, setPushLoading] = useState(false);

  // Firebase Configuration Form state
  const [fcmPanelOpen, setFcmPanelOpen] = useState(false);
  const autoOpenedFcmRef = useRef(false);
  const [quickSnippet, setQuickSnippet] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [authDomain, setAuthDomain] = useState('');
  const [projectId, setProjectId] = useState('');
  const [messagingSenderId, setMessagingSenderId] = useState('');
  const [appId, setAppId] = useState('');
  const [vapidKey, setVapidKey] = useState('');
  const [serviceAccountJson, setServiceAccountJson] = useState('');
  const [savingFcm, setSavingFcm] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearingFcm, setClearingFcm] = useState(false);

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
    const storedFcm = getStoredFcmToken();
    setHasFcmToken(Boolean(storedFcm.token));

    try {
      const status = await adminApi.getPushStatus();
      setDevicesCount(status.subscribedDevicesCount);
      setMigrationsReady(status.migrationsReady ?? null);

      if (status.fcm) {
        setFcmEnabled(status.fcm.enabled);
        setFcmServerConfigured(status.fcm.serverConfigured);
        setFcmTokensCount(status.fcm.subscribedTokensCount);
        setFcmSource(status.fcm.source);
        setMaskedClientEmail(status.fcm.maskedClientEmail || '');

        setApiKey((prev) => prev || status.fcm.config.apiKey || '');
        setAuthDomain((prev) => prev || status.fcm.config.authDomain || '');
        setProjectId((prev) => prev || status.fcm.config.projectId || '');
        setMessagingSenderId((prev) => prev || status.fcm.config.messagingSenderId || '');
        setAppId((prev) => prev || status.fcm.config.appId || '');
        setVapidKey((prev) => prev || status.fcm.config.vapidKey || '');

        if (!autoOpenedFcmRef.current && status.fcm.webConfigured && !status.fcm.serverConfigured) {
          autoOpenedFcmRef.current = true;
          setFcmPanelOpen(true);
        }
      }
    } catch {
      // ignore if tables not migrated yet
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getNotifications({ unread_only: filterUnread, limit: 40 });
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      showToastRef.current(err instanceof Error ? err.message : 'تعذر تحميل الإشعارات', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterUnread]);

  useEffect(() => {
    void loadNotifications();
    void loadPushInfo();
  }, [loadNotifications, loadPushInfo]);

  const handleEnableDeviceNotifications = async () => {
    setPushLoading(true);
    try {
      const res = await enableDeviceAndBrowserNotifications();
      await loadPushInfo();
      if (res.mode === 'fcm') {
        showToast(
          'تم تفعيل إشعارات Firebase على هذا الجهاز بنجاح! ستصلك التنبيهات حتى بعد إغلاق اللوحة أو المتصفح.',
          'success'
        );
      } else if (res.mode === 'push') {
        if (res.fcmError) {
          showToast(
            `تعذر إصدار رمز Firebase (${res.fcmError}) — تم التفعيل عبر Web Push في الخلفية مؤقتاً.`,
            'info'
          );
        } else {
          showToast(
            'تم تفعيل إشعارات الخلفية لهذا الجهاز بنجاح (تعمل حتى بعد إغلاق اللوحة).',
            'success'
          );
        }
      } else if (res.mode === 'browser_only') {
        showToast(
          res.fcmError
            ? `تم تفعيل تنبيهات المتصفح فقط (${res.fcmError})`
            : 'تم تفعيل تنبيهات المتصفح الفورية (ملاحظة: لتشغيلها بعد إغلاق اللوحة تأكد من تفعيل HTTPS وترحيلات D1 وإعداد Firebase).',
          'info'
        );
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
      showToast('تم إيقاف إشعارات الخلفية لهذا الجهاز', 'info');
    } finally {
      setPushLoading(false);
    }
  };

  const handleTestNotification = async () => {
    setPushLoading(true);
    try {
      if (soundEnabled) playNotificationChime();
      if (hasFcmToken || hasPushSub || fcmTokensCount > 0 || devicesCount > 0) {
        let res = await adminApi.sendTestPush();

        // Automatically renew browser PushSubscription + FCM token if it had a mismatched VAPID key
        if (
          res.sent === 0 &&
          res.errorDetail &&
          (res.errorDetail.includes('THIRD_PARTY_AUTH_ERROR') ||
            res.errorDetail.includes('SENDER_ID_MISMATCH'))
        ) {
          const renewed = await enableDeviceAndBrowserNotifications({ forceRenew: true });
          await loadPushInfo();
          if (renewed.mode === 'fcm') {
            res = await adminApi.sendTestPush();
          }
        }

        if (res.sent > 0) {
          showToast(
            res.fcmSent
              ? `تم إرسال إشعار تجريبي عبر Firebase إلى ${res.fcmSent} جهاز بنجاح`
              : 'تم إرسال إشعار تجريبي في الخلفية إلى جهازك بنجاح',
            'success'
          );
          return;
        }
        if (res.errorDetail) {
          if (res.errorDetail.includes('THIRD_PARTY_AUTH_ERROR')) {
            showToast(
              'رفضت خدمة المتصفح المفتاح (THIRD_PARTY_AUTH_ERROR): تأكد من مطابقة مفتاح Web Push (VAPID Key) من Firebase Console -> Cloud Messaging لنفس مشروع shiban-a2757 ثم أعد تفعيل إشعارات الجهاز.',
              'error'
            );
          } else {
            showToast(`فشل إرسال الإشعار: ${res.errorDetail}`, 'error');
          }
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

  const handleQuickSnippetChange = (val: string) => {
    setQuickSnippet(val);
    const parsed = parseFirebaseWebConfigSnippet(val);
    if (parsed) {
      if (parsed.apiKey) setApiKey(parsed.apiKey);
      if (parsed.authDomain) setAuthDomain(parsed.authDomain);
      if (parsed.projectId) setProjectId(parsed.projectId);
      if (parsed.messagingSenderId) setMessagingSenderId(parsed.messagingSenderId);
      if (parsed.appId) setAppId(parsed.appId);
      if (parsed.vapidKey) setVapidKey(parsed.vapidKey);
      showToast('تم استخراج بيانات Firebase Config تلقائياً بنجاح', 'success');
    }
  };

  const handleServiceAccountFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setServiceAccountJson(content);
      const parsed = JSON.parse(content) as { project_id?: string };
      if (parsed.project_id && !projectId) {
        setProjectId(parsed.project_id);
      }
      showToast(`تم قراءة ملف حساب الخدمة (${file.name}) بنجاح`, 'success');
    } catch {
      showToast('تعذر قراءة ملف JSON المحدد، تأكد من أنه ملف حساب خدمة صالح من Firebase.', 'error');
    }
  };

  const handleSaveFirebaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceAccountJson.trim() && !fcmServerConfigured) {
      showToast(
        'يرجى رفع أو لصق ملف Service Account JSON لتتمكن المنصة من إرسال إشعارات Firebase عند إغلاق اللوحة.',
        'error'
      );
      return;
    }

    setSavingFcm(true);
    try {
      await adminApi.saveFirebaseConfig({
        apiKey: apiKey.trim(),
        authDomain: authDomain.trim() || undefined,
        projectId: projectId.trim(),
        messagingSenderId: messagingSenderId.trim(),
        appId: appId.trim(),
        vapidKey: vapidKey.trim(),
        serviceAccountJson: serviceAccountJson.trim() || undefined,
      });

      setServiceAccountJson('');
      showToast('تم حفظ إعدادات Firebase Cloud Messaging بنجاح', 'success');

      if (permission === 'granted') {
        const bindRes = await enableDeviceAndBrowserNotifications({ forceRenew: true });
        if (bindRes.mode === 'fcm') {
          showToast('تم ربط هذا الجهاز مع Firebase بنجاح!', 'success');
        } else if (bindRes.fcmError) {
          showToast(`تم الحفظ، ولكن تعذر ربط المتصفح الحالي: ${bindRes.fcmError}`, 'info');
        }
      }
      await loadPushInfo();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ إعدادات Firebase', 'error');
    } finally {
      setSavingFcm(false);
    }
  };

  const handleClearFirebaseConfig = async () => {
    setClearingFcm(true);
    try {
      await adminApi.clearFirebaseConfig();
      setApiKey('');
      setAuthDomain('');
      setProjectId('');
      setMessagingSenderId('');
      setAppId('');
      setVapidKey('');
      setServiceAccountJson('');
      setQuickSnippet('');
      setClearConfirmOpen(false);
      await loadPushInfo();
      showToast('تم مسح إعدادات Firebase وإيقاف رموزها بنجاح', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف إعدادات Firebase', 'error');
    } finally {
      setClearingFcm(false);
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
      void refreshNotificationsRef.current?.();
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await adminApi.markAllNotificationsRead();
      setUnreadCount(res.unreadCount);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      void refreshNotificationsRef.current?.();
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

  const activeBackgroundConnected =
    permission === 'granted' && (hasFcmToken || hasPushSub || fcmTokensCount > 0 || devicesCount > 0);
  const usingFirebaseMode = fcmEnabled && (hasFcmToken || fcmTokensCount > 0);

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

      {/* Migration warning if remote DB hasn't applied 0003/0004 */}
      {migrationsReady && (!migrationsReady.webPush || !migrationsReady.fcm) && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700/50 p-4 flex items-start gap-3 text-amber-900 dark:text-amber-200 text-xs sm:text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            <p className="font-bold">تحتاج قاعدة البيانات على الخادم لتطبيق ترحيلات الإشعارات الجديدة:</p>
            <code className="block rounded-lg bg-amber-100/90 dark:bg-slate-900 px-3 py-1.5 text-xs font-mono ltr:text-left" dir="ltr">
              npx wrangler d1 migrations apply global-platform-db --remote
            </code>
          </div>
        </div>
      )}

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
                إشعارات الجهاز والمتصفح في الخلفية
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                  usingFirebaseMode
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                    : permission === 'granted' && activeBackgroundConnected
                    ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30'
                    : permission === 'granted'
                    ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300'
                    : permission === 'denied'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                {usingFirebaseMode
                  ? `متصل عبر Firebase (${fcmTokensCount} جهاز)`
                  : permission === 'granted'
                  ? hasPushSub
                    ? `Web Push مفعّل (${devicesCount} جهاز)`
                    : 'مفعّلة في المتصفح فقط'
                  : permission === 'denied'
                  ? 'محظورة من المتصفح'
                  : permission === 'unsupported'
                  ? 'غير مدعومة'
                  : 'غير مفعّلة'}
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {usingFirebaseMode
                ? 'تصلك رسالة إشعار عبر Firebase مباشرة على شاشة الجهاز والمتصفح حتى إذا خرجت من اللوحة أو أغلقت التبويب بالكامل.'
                : permission === 'granted' && hasPushSub
                ? 'تصلك إشعارات الخلفية مباشرة حتى عند إغلاق اللوحة، ويمكنك ربط Firebase بالأسفل لاعتماد قناة FCM الرسمية.'
                : permission === 'denied'
                ? 'لتلقي الإشعارات، افتح إعدادات الموقع من أيقونة القفل بجانب الرابط واسمح بالإشعارات ثم أعد المحاولة.'
                : 'فعّل الإشعارات لتصل طلبات التسجيل الجديدة كرسالة تنبيه مباشرة على هاتفك أو حاسوبك حتى بعد إغلاق اللوحة.'}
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
              {(!activeBackgroundConnected || (fcmEnabled && !hasFcmToken)) && (
                <button
                  type="button"
                  disabled={pushLoading}
                  onClick={handleEnableDeviceNotifications}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1769AA] hover:bg-[#13568c] px-3.5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
                >
                  <span>{fcmEnabled ? 'ربط الجهاز بـ Firebase' : 'ربط بالخلفية'}</span>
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
              {activeBackgroundConnected && (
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

      {/* Firebase Cloud Messaging (FCM v1) Integration Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div
          onClick={() => setFcmPanelOpen((prev) => !prev)}
          className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Flame className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  إعدادات الربط مع Firebase Cloud Messaging (FCM)
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                    fcmEnabled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                      : projectId
                      ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  {fcmEnabled
                    ? fcmSource === 'env'
                      ? 'مهيأ عبر متغيرات Cloudflare'
                      : 'مفعّل ومتصل'
                    : projectId
                    ? `مشروع ${projectId} جاهز — أضف VAPID وحساب الخدمة`
                    : 'غير مهيأ بعد'}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                اربط مشروعك في Firebase لإرسال إشعارات الدفع السحابية عبر Google FCM حتى عند إغلاق لوحة التحكم والمتصفح.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <span>{fcmPanelOpen ? 'إخفاء الإعدادات' : 'إعداد أو تعديل Firebase'}</span>
            {fcmPanelOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {fcmPanelOpen && (
          <form
            onSubmit={handleSaveFirebaseConfig}
            className="border-t border-slate-100 dark:border-slate-800 p-5 sm:p-6 space-y-5 bg-slate-50/40 dark:bg-slate-900/40"
          >
            {/* Setup guide */}
            <div className="rounded-xl border border-[#1769AA]/20 bg-[#1769AA]/[0.04] dark:bg-sky-950/20 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
              <p className="font-bold text-[#10243A] dark:text-sky-300">
                خطوات جلب مفاتيح الربط من Firebase Console:
              </p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  افتح مشروعك في{' '}
                  <span className="font-mono font-semibold" dir="ltr">
                    console.firebase.google.com
                  </span>{' '}
                  ← <strong>Project Settings</strong>.
                </li>
                <li>
                  في تبويب <strong>General</strong> أنشئ تطبيق ويب (&lt;/&gt;) وانسخ كود{' '}
                  <code className="font-mono">firebaseConfig</code> في صندوق اللصق السريع بالأسفل.
                </li>
                <li>
                  في تبويب <strong>Cloud Messaging</strong> ← قسم <strong>Web Push certificates</strong> اضغط{' '}
                  <strong>Generate key pair</strong> وانسخ مفتاح <strong>VAPID Key</strong>.
                </li>
                <li>
                  في تبويب <strong>Service accounts</strong> اضغط <strong>Generate new private key</strong>{' '}
                  وارفع ملف الـ <code className="font-mono">.json</code> ليتمكن الخادم من الإرسال حتى واللوحة مغلقة.
                </li>
              </ol>
            </div>

            {/* Quick paste helper */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                لصق كود firebaseConfig السريع (اختياري — يعبّئ الحقول تلقائياً)
              </label>
              <textarea
                rows={3}
                dir="ltr"
                value={quickSnippet}
                onChange={(e) => handleQuickSnippetChange(e.target.value)}
                placeholder={'const firebaseConfig = {\n  apiKey: "...",\n  projectId: "...",\n  messagingSenderId: "...",\n  appId: "..."\n};'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-800 dark:text-slate-100 focus:border-[#1769AA] focus:outline-none"
              />
            </div>

            {/* Core Firebase Web Config inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  Project ID *
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  placeholder="my-firebase-project"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  API Key *
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  Messaging Sender ID *
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={messagingSenderId}
                  onChange={(e) => setMessagingSenderId(e.target.value)}
                  placeholder="123456789012"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  App ID *
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="1:123456789012:web:abcdef..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  Web Push Certificate (VAPID Key من Cloud Messaging) *
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={vapidKey}
                  onChange={(e) => setVapidKey(e.target.value)}
                  placeholder="B..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>
            </div>

            {/* Service Account JSON section */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#1769AA] dark:text-sky-400" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    بيانات حساب الخدمة (Service Account JSON) لإرسال FCM v1 من الخادم
                  </span>
                </div>

                {fcmServerConfigured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>محفوظ بأمان ({maskedClientEmail})</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/70 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
                  <Upload className="h-3.5 w-3.5 text-[#1769AA]" />
                  <span>اختر ملف Service Account (.json)</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleServiceAccountFile}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-slate-400">
                  {fcmServerConfigured
                    ? 'اتركه فارغاً للاحتفاظ بالمفتاح المحفوظ حالياً، أو ارفع ملفاً جديداً للاستبدال.'
                    : 'يتم تشفير المفتاح وحفظه في الخادم فقط ولا يُعاد إرساله للمتصفح أبداً.'}
                </span>
              </div>

              <textarea
                rows={3}
                dir="ltr"
                value={serviceAccountJson}
                onChange={(e) => setServiceAccountJson(e.target.value)}
                placeholder='{ "type": "service_account", "project_id": "...", "private_key": "-----BEGIN PRIVATE KEY-----...", "client_email": "firebase-adminsdk-...@...iam.gserviceaccount.com" }'
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 focus:border-[#1769AA] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={savingFcm}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#10243A] to-[#1769AA] hover:opacity-95 px-5 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-60"
                >
                  {savingFcm ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Flame className="h-4 w-4" />
                  )}
                  <span>حفظ إعدادات Firebase وربط الإشعارات</span>
                </button>
              </div>

              {(fcmEnabled || projectId) && fcmSource !== 'env' && (
                <button
                  type="button"
                  onClick={() => setClearConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف الربط</span>
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Notifications List */}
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

      <ConfirmModal
        open={clearConfirmOpen}
        title="حذف إعدادات Firebase Cloud Messaging"
        message="هل أنت متأكد من حذف بيانات الربط مع Firebase وإيقاف رموز FCM المسجلة؟ ستستمر إشعارات Web Push المدمجة في العمل كبديل."
        confirmLabel="حذف الربط"
        loading={clearingFcm}
        onConfirm={handleClearFirebaseConfig}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </div>
  );
}
