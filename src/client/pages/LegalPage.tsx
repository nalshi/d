import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileCheck2, ShieldCheck } from 'lucide-react';
import { Footer } from '../components/landing/Footer';
import { Navbar } from '../components/landing/Navbar';
import { usePlatform } from '../context/PlatformContext';

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const {
    data: { branding },
  } = usePlatform();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [type]);

  const isPrivacy = type === 'privacy';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <Navbar solid />

      <section className="pt-28 pb-12 bg-[#10243A] text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-200 hover:text-white mb-4"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة إلى الرئيسية</span>
          </Link>
          <div className="flex items-center gap-3">
            {isPrivacy ? (
              <ShieldCheck className="h-8 w-8 text-[#5EEAD4]" />
            ) : (
              <FileCheck2 className="h-8 w-8 text-[#5EEAD4]" />
            )}
            <h1 className="font-display text-3xl font-extrabold">
              {isPrivacy ? 'سياسة الخصوصية' : 'شروط الاستخدام'}
            </h1>
          </div>
        </div>
      </section>

      <main className="flex-1 py-12">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-6 text-slate-700 leading-relaxed text-sm sm:text-base">
            {isPrivacy ? (
              <>
                <p>
                  تلتزم <strong>{branding.site_name_ar}</strong> بحماية خصوصية بيانات المشاركين
                  والحفاظ على سرية المعلومات المدخلة عبر استمارة التسجيل الإلكترونية.
                </p>
                <h2 className="font-display text-lg font-bold text-[#10243A]">
                  1. البيانات التي يتم جمعها
                </h2>
                <p>
                  نجمع فقط البيانات الضرورية لدراسة طلبات التدريب والتواصل مع المتقدمين، وتشمل:
                  الاسم الثلاثي، الجامعة، التخصص، الجنس، رقم الهاتف، والبريد الإلكتروني أو النبذة
                  التعريفيّة عند إدخالها اختيارياً.
                </p>
                <h2 className="font-display text-lg font-bold text-[#10243A]">
                  2. استخدام البيانات وحمايتها
                </h2>
                <p>
                  تُحفظ البيانات في قواعد بيانات مؤمّنة ولا يتم مشاركتها مع أي أطراف خارجية غير
                  معنية بإدارة البرامج التدريبية. يقتصر الوصول إلى بيانات المسجلين على المسؤولين
                  المصرح لهم عبر لوحة التحكم المحمية.
                </p>
              </>
            ) : (
              <>
                <p>
                  باستخدامك لبوابة <strong>{branding.site_name_ar}</strong>، فإنك تقر بالالتزام
                  بالضوابط التالية عند تقديم طلب الالتحاق ببرامج التدريب:
                </p>
                <h2 className="font-display text-lg font-bold text-[#10243A]">
                  1. صحة البيانات المدخلة
                </h2>
                <p>
                  يتعهد المتقدم بإدخال بياناته الشخصية والأكاديمية الصحيحة والدقيقة، وتتحمل الإدارة
                  حق استبعاد أي طلب يتضمن معلومات غير صحيحة أو مضللة.
                </p>
                <h2 className="font-display text-lg font-bold text-[#10243A]">
                  2. سياسة التسجيل والقبول
                </h2>
                <p>
                  يُمنع تكرار التسجيل بنفس رقم الهاتف وفق سياسة المنصة المعتمدة، كما أن إرسال
                  الاستمارة يمثل طلباً للمراجعة ولا يعني القبول النهائي إلا بعد إشعار المشارك من
                  قبل إدارة المنصة.
                </p>
              </>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
