import type { Gender, RegistrationStatus } from '../types';

export function formatGender(gender: Gender | string): string {
  return gender === 'female' ? 'أنثى' : 'ذكر';
}

export function getStatusMeta(status: RegistrationStatus | string): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'مقبول',
        badgeClass:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
      };
    case 'rejected':
      return {
        label: 'مرفوض',
        badgeClass:
          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
      };
    case 'waitlisted':
      return {
        label: 'قائمة الانتظار',
        badgeClass:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
      };
    case 'pending':
    default:
      return {
        label: 'قيد المراجعة',
        badgeClass:
          'bg-sky-50 text-[#1769AA] border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
      };
  }
}

export function parseSqliteDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  // SQLite datetime('now') yields "YYYY-MM-DD HH:MM:SS" in UTC
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(dateStr)) {
    return new Date(dateStr.replace(' ', 'T') + 'Z');
  }
  return new Date(dateStr);
}

export function formatDateTimeAr(dateStr: string): string {
  const date = parseSqliteDate(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShortAr(dateStr: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? new Date(`${dateStr}T00:00:00Z`)
    : parseSqliteDate(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('ar-YE', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatRelativeTimeAr(dateStr: string): string {
  const date = parseSqliteDate(dateStr);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `منذ ${diffHr} ساعة`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `منذ ${diffDays} يوم`;
  return formatDateTimeAr(dateStr);
}

export function formatDisplayPhone(phone: string): string {
  if (!phone) return '—';
  // Keep +967 readable LTR
  const cleaned = phone.replace(/^\+967/, '');
  if (cleaned.length === 9) {
    return `+967 ${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`;
  }
  return phone;
}
