import { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { RevealOnScroll } from '../common/RevealOnScroll';

export function FaqSection() {
  const {
    data: { faqs },
  } = usePlatform();
  const [openId, setOpenId] = useState<number | null>(faqs[0]?.id ?? null);

  if (!faqs || faqs.length === 0) {
    return null;
  }

  return (
    <section id="faq" className="py-20 sm:py-24 bg-white">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="text-center space-y-3 mb-12">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1769AA]/10 px-4 py-1.5 text-xs font-bold text-[#1769AA]">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>إجابات وافية</span>
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#10243A]">
              الأسئلة الشائعة
            </h2>
            <p className="text-base text-slate-600">
              كل ما تحتاج معرفته حول آلية التسجيل في مجالات المنصة العالمية.
            </p>
          </div>
        </RevealOnScroll>

        <div className="space-y-3.5">
          {faqs.map((faq, idx) => {
            const isOpen = openId === faq.id;
            return (
              <RevealOnScroll key={faq.id} delayMs={Math.min(idx * 50, 200)}>
                <div
                  className={`rounded-2xl border transition-all duration-200 ${
                    isOpen
                      ? 'border-[#1769AA]/40 bg-[#F4F7FA]/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-right"
                  >
                    <span className="font-display text-base sm:text-lg font-bold text-[#10243A]">
                      {faq.question}
                    </span>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ${
                        isOpen
                          ? 'rotate-180 bg-[#1769AA] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-5 pt-0 text-sm sm:text-base leading-relaxed text-slate-600 border-t border-slate-200/60 mt-0 pt-4">
                      {faq.answer}
                    </div>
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
