import { useState } from 'react';
import { BarChart3, PieChart, TrendingUp, Users } from 'lucide-react';
import type { DashboardData } from '../../types';
import { formatDateShortAr } from '../../utils/formatters';

interface DashboardChartsProps {
  charts: DashboardData['charts'];
  totalRegistrations: number;
}

export function DashboardCharts({ charts, totalRegistrations }: DashboardChartsProps) {
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const days = charts.registrationsByDay;
  const maxDayCount = Math.max(1, ...days.map((d) => d.count));

  const genderTotal =
    charts.registrationsByGender.male + charts.registrationsByGender.female;
  const malePct =
    genderTotal > 0 ? Math.round((charts.registrationsByGender.male / genderTotal) * 100) : 0;
  const femalePct = genderTotal > 0 ? 100 - malePct : 0;

  const maxFieldCount = Math.max(1, ...charts.registrationsByField.map((f) => f.count));

  // SVG Donut geometry
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const maleArc = genderTotal > 0 ? (charts.registrationsByGender.male / genderTotal) * circumference : 0;
  const femaleArc =
    genderTotal > 0 ? (charts.registrationsByGender.female / genderTotal) * circumference : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Chart 1: Registrations by Day (Interactive SVG Column & Area Chart) */}
      <div className="xl:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1769AA]/10 text-[#1769AA] dark:text-sky-400">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                التسجيلات حسب الأيام
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">آخر 14 يوماً</p>
            </div>
          </div>

          {hoveredDayIdx !== null && days[hoveredDayIdx] && (
            <div className="rounded-xl bg-[#10243A] text-white px-3 py-1.5 text-xs font-bold">
              {formatDateShortAr(days[hoveredDayIdx].date)}: {days[hoveredDayIdx].count} طلب
            </div>
          )}
        </div>

        <div className="relative h-56 flex items-end gap-1.5 sm:gap-2.5 pt-4 pb-2 border-b border-slate-100 dark:border-slate-800">
          {days.map((day, idx) => {
            const heightPct = day.count > 0 ? Math.max(8, (day.count / maxDayCount) * 100) : 3;
            const isHovered = hoveredDayIdx === idx;
            return (
              <div
                key={day.date}
                onMouseEnter={() => setHoveredDayIdx(idx)}
                onMouseLeave={() => setHoveredDayIdx(null)}
                className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer"
              >
                <span
                  className={`text-[10px] font-bold mb-1 transition-opacity ${
                    day.count > 0 || isHovered
                      ? 'opacity-100 text-slate-700 dark:text-slate-200'
                      : 'opacity-0'
                  }`}
                >
                  {day.count}
                </span>
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full max-w-[32px] rounded-t-lg transition-all duration-300 ${
                    day.count === 0
                      ? 'bg-slate-200/70 dark:bg-slate-800'
                      : isHovered
                      ? 'bg-[#18A6A6] shadow-md shadow-[#18A6A6]/30'
                      : 'bg-gradient-to-t from-[#10243A] to-[#1769AA] dark:from-[#1769AA] dark:to-[#18A6A6]'
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
          <span>{days[0] ? formatDateShortAr(days[0].date) : ''}</span>
          <span>{days[Math.floor(days.length / 2)] ? formatDateShortAr(days[Math.floor(days.length / 2)].date) : ''}</span>
          <span>{days[days.length - 1] ? formatDateShortAr(days[days.length - 1].date) : ''}</span>
        </div>
      </div>

      {/* Chart 2: Gender Distribution (Donut Chart) */}
      <div className="xl:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col justify-between">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#18A6A6]/15 text-[#18A6A6]">
            <PieChart className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              توزيع المشاركين حسب الجنس
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">الإجمالي: {genderTotal}</p>
          </div>
        </div>

        {genderTotal === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-slate-400">
            <Users className="h-10 w-10 mb-2 opacity-40" />
            <p className="text-xs">لا توجد بيانات تسجيل لعرض التوزيع</p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-5 my-auto">
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  className="text-slate-100 dark:text-slate-800"
                  strokeWidth="18"
                />
                {charts.registrationsByGender.male > 0 && (
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#1769AA"
                    strokeWidth="18"
                    strokeDasharray={`${maleArc} ${circumference}`}
                    strokeLinecap="butt"
                  />
                )}
                {charts.registrationsByGender.female > 0 && (
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#18A6A6"
                    strokeWidth="18"
                    strokeDasharray={`${femaleArc} ${circumference}`}
                    strokeDashoffset={-maleArc}
                    strokeLinecap="butt"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  {genderTotal}
                </span>
                <span className="text-[11px] text-slate-500">مشارك</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#1769AA]" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">ذكور</span>
                </div>
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {charts.registrationsByGender.male} ({malePct}%)
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#18A6A6]" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">إناث</span>
                </div>
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {charts.registrationsByGender.female} ({femalePct}%)
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Chart 3: Registrations by Training Field */}
      <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10243A]/10 text-[#10243A] dark:bg-slate-800 dark:text-slate-200">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              توزيع المشاركين حسب مجالات التدريب
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              إجمالي الطلبات المسجلة في كل مسار تدريبي
            </p>
          </div>
        </div>

        <div className="space-y-3.5 max-h-80 overflow-y-auto pl-1">
          {charts.registrationsByField.map((field) => {
            const widthPct =
              field.count > 0 ? Math.max(4, Math.round((field.count / maxFieldCount) * 100)) : 0;
            return (
              <div key={field.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                    {field.name}
                    {field.is_active === 0 && (
                      <span className="mr-1.5 text-[10px] text-amber-600">(موقوف)</span>
                    )}
                  </span>
                  <span className="font-extrabold text-[#1769AA] dark:text-sky-400 shrink-0">
                    {field.count}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className="h-full rounded-full bg-gradient-to-l from-[#18A6A6] to-[#1769AA] transition-all duration-500"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart 4: Top Popular Fields */}
      <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              أكثر المجالات إقبالاً
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              أعلى 5 مجالات من حيث نسبة التسجيل
            </p>
          </div>
        </div>

        {totalRegistrations === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            ستظهر المجالات الأكثر إقبالاً فور استقبال أولى طلبات التسجيل.
          </div>
        ) : (
          <div className="space-y-4">
            {charts.topFields.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#10243A] text-white font-display text-sm font-extrabold">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.name}
                    </span>
                    <span className="text-xs font-extrabold text-[#18A6A6] shrink-0">
                      {item.percentage}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      style={{ width: `${item.percentage}%` }}
                      className="h-full rounded-full bg-[#18A6A6]"
                    />
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                  {item.count} طلب
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
