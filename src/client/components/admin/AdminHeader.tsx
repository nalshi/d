import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CheckCheck,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAdminTheme } from '../../context/ThemeContext';
import type { AdminNotification } from '../../types';
import {
  enableDeviceAndBrowserNotifications,
  getBrowserPermission,
  isNotificationSupported,
  showDeviceNotification,
} from '../../utils/browserNotifications';
import { formatRelativeTimeAr } from '../../utils/formatters';
import { useToast } from '../common/Toast';

interface AdminHeaderProps {
  notifications: AdminNotification[];
  unreadCount: number;
  onOpenMobileSidebar: () => void;
  onOpenQuickSearch: () => void;
  onMarkRead: (id: number) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}

export function AdminHeader({
  notifications,
  unreadCount,
  onOpenMobileSidebar,
  onOpenQuickSearch,
  onMarkRead,
  onMarkAllRead,
}: AdminHeaderProps) {
  const { admin, logout } = useAuth();
  const { mode, toggle } = useAdminTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [permState, setPermState] = useState(() => getBrowserPermission());
  const [enablingPush, setEnablingPush] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleEnableBrowserNotifications = async () => {
    setEnablingPush(true);
    try {
      const res = await enableDeviceAndBrowserNotifications();
      setPermState(getBrowserPermission());
      if (res.mode === 'push' || res.mode === 'browser_only') {
        showToast(
          res.mode === 'push'
            ? 'تم تفعيل إشعارات الجهاز والمتصفح في الخلفية بنجاح'
            : 'تم تفعيل إشعارات المتصفح الفورية بنجاح',
          'success'
        );
        await showDeviceNotification({
          title: 'إشعارات المنصة العالمية مفعّلة',
          body: 'ستصلك رسالة تنبيه فورية على هذا الجهاز عند تسجيل أي مشارك جديد.',
          url: '/admin/notifications',
          tag: 'gp-enable-confirm',
        });
      } else if (res.mode === 'denied') {
        showToast(
          'تم حظر الإشعارات في إعدادات المتصفح. يرجى السماح بها من أيقونة القفل بجانب الرابط.',
          'error'
        );
      } else {
        showToast('المتصفح الحالي لا يدعم إشعارات سطح المكتب.', 'info');
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const handleNotificationClick = async (item: AdminNotification) => {
    setNotifOpen(false);
    if (item.is_read === 0) {
      await onMarkRead(item.id);
    }
    navigate(`/admin/registrations/${item.registration_id}`);
  };

  return (
    <header className="sticky top-0 z-30 h-20 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="فتح قائمة الإدارة"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Quick Search Trigger */}
        <button
          type="button"
          onClick={onOpenQuickSearch}
          className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-500 dark:text-slate-300 hover:border-[#1769AA] transition-colors min-w-[170px] sm:min-w-[260px]"
        >
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <span className="truncate">بحث سريع عن مشارك أو طلب...</span>
          <kbd className="hidden md:inline-block mr-auto rounded bg-white dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 border border-slate-200 dark:border-slate-600">
            Ctrl+K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Quick Enable Device/Browser Notifications Button */}
        {isNotificationSupported() && permState !== 'granted' && (
          <button
            type="button"
            disabled={enablingPush}
            onClick={handleEnableBrowserNotifications}
            title="تفعيل إشعارات الجهاز والمتصفح"
            className="hidden md:inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#18A6A6]/40 bg-[#18A6A6]/10 px-3 text-xs font-bold text-[#0f766e] dark:text-[#5EEAD4] hover:bg-[#18A6A6]/20 transition-colors"
          >
            <BellRing className="h-4 w-4" />
            <span>{enablingPush ? 'جاري التفعيل...' : 'تفعيل إشعارات الجهاز'}</span>
          </button>
        )}

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          onClick={toggle}
          title={mode === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
          aria-label={mode === 'dark' ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-amber-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          {mode === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        {/* Notifications Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            aria-label="الإشعارات"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -left-1 inline-flex min-w-[20px] h-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute left-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden z-50 gp-animate-in">
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  الإشعارات ({unreadCount} غير مقروء)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1769AA] dark:text-sky-400 hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>تحديد الكل كمقروء</span>
                  </button>
                )}
              </div>

              {isNotificationSupported() && permState !== 'granted' && (
                <div className="px-4 py-2.5 bg-[#18A6A6]/10 border-b border-[#18A6A6]/20 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    فعّل إشعارات المتصفح لتصلك رسالة على جهازك
                  </span>
                  <button
                    type="button"
                    disabled={enablingPush}
                    onClick={handleEnableBrowserNotifications}
                    className="rounded-lg bg-[#18A6A6] px-2.5 py-1 text-[11px] font-bold text-white shrink-0"
                  >
                    تفعيل
                  </button>
                </div>
              )}

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    لا توجد إشعارات حالياً
                  </div>
                ) : (
                  notifications.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNotificationClick(item)}
                      className={`w-full text-right px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-start gap-3 ${
                        item.is_read === 0
                          ? 'bg-sky-50/60 dark:bg-sky-950/30'
                          : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${
                          item.is_read === 0 ? 'bg-[#18A6A6]' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.participant_name}
                        </p>
                        <p className="text-xs text-[#1769AA] dark:text-sky-400 font-medium mt-0.5">
                          المجال: {item.training_field_name}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {formatRelativeTimeAr(item.created_at)}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-800/50 text-center">
                <Link
                  to="/admin/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs font-bold text-[#1769AA] dark:text-sky-400 hover:underline"
                >
                  عرض جميع الإشعارات
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Admin User Pill & Logout */}
        <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5">
          <UserCheck className="h-4 w-4 text-[#18A6A6]" />
          <div className="text-right leading-tight">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              {admin?.full_name || 'المدير'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {admin?.username}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          title="تسجيل الخروج"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden md:inline">خروج</span>
        </button>
      </div>
    </header>
  );
}
