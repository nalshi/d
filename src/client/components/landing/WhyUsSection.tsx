import {
  CheckCircle,
  Cpu,
  Layers,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import { RevealOnScroll } from '../common/RevealOnScroll';

const ADVANTAGES = [
  {
    title: 'تجربة تسجيل سهلة',
    description: 'استمارة ذكية ومقسمة بوضوح مع تعبئة تلقائية للمجال المختار دون تعقيد.',
    icon: Sparkles,
  },
  {
    title: 'مجالات متنوعة',
    description: 'باقة شاملة من التخصصات التقنية والإدارية والمالية والريادية الحديثة.',
    icon: LayoutGrid,
  },
  {
    title: 'واجهة رقمية حديثة',
    description: 'تصميم متجاوب وسريع يعمل بكفاءة عالية على الحاسوب والهواتف الذكية.',
    icon: Layers,
  },
  {
    title: 'إدارة إلكترونية للطلبات',
    description: 'نظام مركزي لمعالجة الطلبات وتحديث حالاتها وإصدار أرقام متابعة دقيقة.',
    icon: Cpu,
  },
  {
    title: 'تجربة منظمة وواضحة',
    description: 'مسار شفاف من لحظة استكشاف المجال وحتى استلام تأكيد الطلب ومتابعته.',
    icon: CheckCircle,
  },
];

export function WhyUsSection() {
  return (
    <section className="py-20 sm:py-24 bg-[#10243A] text-white relative overflow-hidden">
      <div className="absolute inset-0 gp-grid-pattern opacity-45 pointer-events-none" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center rounded-full bg-[#18A6A6]/20 border border-[#18A6A6]/35 px-4 py-1.5 text-xs font-bold text-[#5EEAD4]">
                قيمة مؤسسية حقيقية
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
                لماذا المنصة العالمية؟
              </h2>
              <p className="text-base text-slate-300 leading-relaxed">
                صُممت المنصة العالمية لتقديم تجربة رقمية موثوقة تجمع بين جودة المحتوى التدريبي
                وسهولة التقديم الإداري.
              </p>
            </div>
          </div>
        </RevealOnScroll>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {ADVANTAGES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <RevealOnScroll
                key={item.title}
                delayMs={idx * 65}
                className={idx === 4 ? 'sm:col-span-2 lg:col-span-1' : ''}
              >
                <div className="h-full rounded-3xl border border-white/12 bg-white/6 backdrop-blur-md p-7 transition-all duration-300 hover:bg-white/10 hover:border-[#18A6A6]/50">
                  <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#18A6A6]/20 text-[#5EEAD4] border border-[#18A6A6]/30">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mb-2.5">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-300">{item.description}</p>
                </div>
              </RevealOnScroll>
            );
          })}
        </div>
      </div>
    </section>
  );
}
