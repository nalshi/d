import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'navy' | 'blue' | 'teal' | 'emerald' | 'amber' | 'rose';
}

const TONE_CLASSES: Record<NonNullable<StatCardProps['tone']>, string> = {
  navy: 'bg-[#10243A]/10 text-[#10243A] dark:bg-slate-700/60 dark:text-slate-200',
  blue: 'bg-[#1769AA]/12 text-[#1769AA] dark:bg-sky-500/15 dark:text-sky-300',
  teal: 'bg-[#18A6A6]/15 text-[#0f766e] dark:bg-teal-500/15 dark:text-teal-300',
  emerald: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-500/12 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  rose: 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'blue',
}: StatCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{title}</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${TONE_CLASSES[tone]}`}
        >
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
}
