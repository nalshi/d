import { Check } from 'lucide-react';

interface RegistrationStepsProps {
  currentStep: 2 | 3;
}

export function RegistrationSteps({ currentStep }: RegistrationStepsProps) {
  const steps = [
    { id: 1, label: 'اختيار المجال التدريبي' },
    { id: 2, label: 'تعبئة استمارة التسجيل' },
    { id: 3, label: 'إصدار رقم الطلب والتأكيد' },
  ];

  return (
    <div className="mb-8 no-print">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {steps.map((step) => {
          const isCompleted = step.id < currentStep || (currentStep === 3 && step.id === 3);
          const isCurrent = step.id === currentStep && currentStep !== 3;
          return (
            <div
              key={step.id}
              className={`relative rounded-2xl border p-3.5 sm:p-4 transition-all ${
                isCompleted
                  ? 'border-[#18A6A6]/40 bg-[#18A6A6]/10'
                  : isCurrent
                  ? 'border-[#1769AA] bg-white shadow-sm'
                  : 'border-slate-200 bg-white/60 opacity-70'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCompleted
                      ? 'bg-[#18A6A6] text-white'
                      : isCurrent
                      ? 'bg-[#1769AA] text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : step.id}
                </div>
                <span
                  className={`text-xs sm:text-sm font-bold leading-snug ${
                    isCompleted || isCurrent ? 'text-[#10243A]' : 'text-slate-500'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
