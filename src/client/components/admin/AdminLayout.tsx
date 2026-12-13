import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AdminThemeProvider } from '../../context/ThemeContext';
import { adminApi } from '../../services/adminApi';
import type { AdminNotification } from '../../types';
import {
  playNotificationChime,
  showDeviceNotification,
  syncExistingPushSubscription,
} from '../../utils/browserNotifications';
import { useToast } from '../common/Toast';
import { AdminHeader } from './AdminHeader';
import { AdminSidebar } from './AdminSidebar';
import { QuickSearchModal } from './QuickSearchModal';

export interface AdminOutletContext {
  refreshNotifications: () => Promise<void>;
  unreadCount: number;
}

function AdminShell() {
  const { admin, loading } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const latestNotifIdRef = useRef<number | null>(null);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const adminId = admin?.id;

  const fetchNotifications = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await adminApi.getNotifications({ limit: 15 });
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);

      const newest = res.notifications[0];
      if (newest) {
        if (
          latestNotifIdRef.current !== null &&
          newest.id > latestNotifIdRef.current &&
          newest.is_read === 0
        ) {
          showToastRef.current(
            `${newest.participant_name} — ${newest.training_field_name}`,
            'notification',
            'تسجيل جديد في المنصة'
          );

          try {
            if (window.localStorage.getItem('gp_notif_sound') !== 'off') {
              playNotificationChime();
            }
          } catch {
            // ignore
          }

          void showDeviceNotification({
            title: 'طلب تسجيل جديد — المنصة العالمية',
            body: `${newest.participant_name} — ${newest.training_field_name}`,
            url: `/admin/registrations/${newest.registration_id}`,
            tag: `gp-reg-${newest.registration_id}`,
            onNavigate: (url) => navigateRef.current(url),
          });
        }
        latestNotifIdRef.current = newest.id;
      } else if (latestNotifIdRef.current === null) {
        latestNotifIdRef.current = 0;
      }
    } catch {
      // ignore transient network polling failure
    }
  }, [adminId]);

  useEffect(() => {
    if (!adminId) return;
    void syncExistingPushSubscription();
    void fetchNotifications();
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 10_000);

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'GP_PUSH_NOTIFICATION') {
        void fetchNotifications();
      }
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      clearInterval(interval);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, [adminId, fetchNotifications]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setQuickSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleMarkRead = async (id: number) => {
    const res = await adminApi.markNotificationRead(id);
    setUnreadCount(res.unreadCount);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
    );
  };

  const handleMarkAllRead = async () => {
    const res = await adminApi.markAllNotificationsRead();
    setUnreadCount(res.unreadCount);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const outletContext = useMemo<AdminOutletContext>(
    () => ({
      refreshNotifications: fetchNotifications,
      unreadCount,
    }),
    [fetchNotifications, unreadCount]
  );

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F7FA] dark:bg-slate-950 text-[#10243A] dark:text-white gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#1769AA]" />
        <p className="text-sm font-medium">جاري التحقق من جلسة الإدارة...</p>
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  return (
    <div className="min-h-screen flex bg-[#F4F7FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <AdminSidebar
        unreadCount={unreadCount}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <AdminHeader
          notifications={notifications}
          unreadCount={unreadCount}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenQuickSearch={() => setQuickSearchOpen(true)}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet context={outletContext} />
        </main>
      </div>

      <QuickSearchModal
        open={quickSearchOpen}
        onClose={() => setQuickSearchOpen(false)}
      />
    </div>
  );
}

export function AdminLayout() {
  return (
    <AdminThemeProvider>
      <AdminShell />
    </AdminThemeProvider>
  );
}
