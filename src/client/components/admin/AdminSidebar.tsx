import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  Bell,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LockKeyhole,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

interface AdminSidebarProps {
  unreadCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  unreadCount,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const navItems = [
    { to: '/admin', label: 'لوحة الإحصائيات', icon: LayoutDashboard, end: true },
    { to: '/admin/registrations', label: 'إدارة المسجلين', icon: Users },
    { to: '/admin/fields', label: 'مجالات التدريب', icon: Layers },
    { to: '/admin/registration-control', label: 'التحكم بالتسجيل', icon: LockKeyhole },
    {
      to: '/admin/notifications',
      label: 'الإشعارات',
      icon: Bell,
      badge: unreadCount,
    },
    { to: '/admin/activity-logs', label: 'سجل العمليات', icon: Activity },
    { to: '/admin/settings', label: 'إعدادات المنصة', icon: Settings },
  ];

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#10243A] text-white">
      <div className="flex h-20 items-center justify-between px-5 border-b border-white/10">
        <Link to="/admin" onClick={onCloseMobile}>
          <BrandLogo variant="dark" />
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
          aria-label="إغلاق القائمة الجانبية"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1.5" aria-label="قائمة الإدارة">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-l from-[#1769AA] to-[#18A6A6] text-white shadow-md shadow-black/20 font-bold'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5 shrink-0" />
                <span>{item.label}</span>
              </div>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="inline-flex min-w-[22px] h-[22px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-slate-200 hover:bg-white/10 transition-colors"
        >
          <span>معاينة الموقع العام</span>
          <ExternalLink className="h-4 w-4 text-[#5EEAD4]" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 border-l border-slate-200 dark:border-slate-800 no-print">
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
