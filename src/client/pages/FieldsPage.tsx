import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import { FieldsSection } from '../components/landing/FieldsSection';
import { Footer } from '../components/landing/Footer';
import { Navbar } from '../components/landing/Navbar';

export function FieldsPage() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <Navbar solid />

      <section className="pt-28 pb-12 bg-gradient-to-br from-[#10243A] via-[#133354] to-[#1769AA] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-200 hover:text-white mb-5 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة إلى الصفحة الرئيسية</span>
          </Link>

          <div className="flex items-start gap-4">
            <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 border border-white/15">
              <Layers className="h-7 w-7 text-[#5EEAD4]" />
            </div>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
                دليل مجالات التدريب
              </h1>
              <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
                استعرض جميع المجالات التدريبية المعتمدة في المنصة العالمية، واختر المسار الذي
                يتناسب مع تخصصك وطموحاتك المهنية للتسجيل الفوري.
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="flex-1">
        <FieldsSection showAllLink={false} />
      </main>

      <Footer />
    </div>
  );
}
