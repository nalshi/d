import { Award, BriefcaseBusiness, Rocket } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { RevealOnScroll } from '../common/RevealOnScroll';

const PILLAR_ICONS = [Award, BriefcaseBusiness, Rocket];

export function AboutSection() {
  const {
    data: { content },
  } = usePlatform();

  return (
    <section id="about" className="py-20 sm:py-24 bg-[#F4F7FA]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="mx-auto max-w-3xl text-center space-y-4">
            <span className="inline-flex items-center rounded-full bg-[#1769AA]/10 px-4 py-1.5 text-xs font-bold text-[#1769AA]">
              عن المنصة العالمية
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#10243A]">
              {content.about_title}
            </h2>
            <p className="text-base sm:text-lg leading-relaxed text-slate-600">
              {content.about_description}
            </p>
          </div>
        </RevealOnScroll>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {content.about_pillars.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index % PILLAR_ICONS.length];
            return (
              <RevealOnScroll key={pillar.title} delayMs={index * 90}>
                <div className="group relative h-full rounded-3xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-[#18A6A6]/40">
                  <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#10243A] to-[#1769AA] text-white shadow-md shadow-[#10243A]/15 transition-transform duration-300 group-hover:scale-105">
                    <Icon className="h-7 w-7 text-[#5EEAD4]" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#10243A] mb-3">
                    {pillar.title}
                  </h3>
                  <p className="text-sm sm:text-base leading-relaxed text-slate-600">
                    {pillar.description}
                  </p>
                  <div className="mt-6 h-1 w-12 rounded-full bg-[#18A6A6]/40 transition-all duration-300 group-hover:w-20 group-hover:bg-[#18A6A6]" />
                </div>
              </RevealOnScroll>
            );
          })}
        </div>
      </div>
    </section>
  );
}
