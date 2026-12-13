import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Compass,
  FileText,
  SearchCheck,
  Send,
} from 'lucide-react';
import { RevealOnScroll } from '../common/RevealOnScroll';

const STEPS = [
  {
    number: '01',
    title: 'الخطوة الأولى',
    subtitle: 'استكشف مجالات التدريب',
    description: 'تصفح جميع المسارات التدريبية المتاحة وتعرف على أهداف كل مجال ووصفه المختصر.',
    icon: Compass,
  },
  {
    number: '02',
    title: 'الخطوة الثانية',
    subtitle: 'اختر المجال المناسب',
    description: 'اضغط على زر "اختر هذا المجال" ليتم تثبيت اختيارك ونقلك مباشرة إلى الاستمارة.',
    icon: CheckSquare,
  },
  {
    number: '03',
    title: 'الخطوة الثالثة',
    subtitle: 'أدخل بياناتك',
    description: 'أكمل البيانات الأكاديمية والشخصية بدقة مع التحقق الفوري من صحة المدخلات.',
    icon: FileText,
  },
  {
    number: '04',
    title: 'الخطوة الرابعة',
    subtitle: 'أرسل طلبك',
    description: 'اعتمد إرسال الاستمارة ليتم حفظها في النظام وإصدار رقم طلب فريد خاص بك.',
    icon: Send,
  },
  {
    number: '05',
    title: 'الخطوة الخامسة',
    subtitle: 'تابع حالة طلبك',
    description: 'استخدم رقم الطلب ورقم الهاتف للتحقق من حالة قبولك ومستجدات التسجيل.',
    icon: SearchCheck,
    link: '/track',
  },
];

export function StepsSection() {
  return (
    <section id="steps" className="py-20 sm:py-24 bg-[#F4F7FA] gp-dot-pattern relative">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="mx-auto max-w-2xl text-center space-y-3 mb-14">
            <span className="inline-flex items-center rounded-full bg-[#10243A]/8 px-4 py-1.5 text-xs font-bold text-[#10243A]">
              خطوات واضحة ومنظمة
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#10243A]">
              آلية التسجيل في المنصة
            </h2>
            <p className="text-base text-slate-600">
              خمس خطوات بسيطة وسريعة تفصلك عن بدء رحلتك التدريبية معنا.
            </p>
          </div>
        </RevealOnScroll>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <RevealOnScroll key={step.number} delayMs={index * 70}>
                <div className="relative h-full rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1769AA]/10 text-[#1769AA]">
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="font-display text-2xl font-extrabold text-slate-200">
                        {step.number}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-[#18A6A6] mb-1">{step.title}</div>
                    <h3 className="font-display text-lg font-bold text-[#10243A] mb-2">
                      {step.subtitle}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600">{step.description}</p>
                  </div>

                  {step.link && (
                    <Link
                      to={step.link}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#1769AA] hover:underline"
                    >
                      <span>انتقل إلى متابعة الطلب ←</span>
                    </Link>
                  )}
                </div>
              </RevealOnScroll>
            );
          })}
        </div>
      </div>
    </section>
  );
}
