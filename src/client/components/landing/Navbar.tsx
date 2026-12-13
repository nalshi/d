import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Menu, SearchCheck, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { BrandLogo } from '../common/BrandLogo';

const NAV_LINKS = [
  { label: 'الرئيسية', hash: '#hero' },
  { label: 'عن المنصة', hash: '#about' },
  { label: 'مجالات التدريب', hash: '#fields' },
  { label: 'آلية التسجيل', hash: '#steps' },
  { label: 'الأسئلة الشائعة', hash: '#faq' },
];

export function Navbar({ solid = false }: { solid?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    data: { registration },
  } = usePlatform();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  const useLightHeader = solid || scrolled;

  const handleNavClick = (hash: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }
    const target = document.querySelector(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        useLightHeader
          ? 'bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm'
          : 'bg-transparent border-b border-white/10'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-4">
          <Link to="/" aria-label="العودة إلى الرئيسية">
            <BrandLogo variant={useLightHeader ? 'light' : 'dark'} />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="التنقل الرئيسي">
            {NAV_LINKS.map((item) => (
              <button
                key={item.hash}
                type="button"
                onClick={() => handleNavClick(item.hash)}
                className={`rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                  useLightHeader
                    ? 'text-slate-700 hover:text-[#1769AA] hover:bg-slate-100/80'
                    : 'text-slate-100 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
            <Link
              to="/track"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                useLightHeader
                  ? 'text-slate-700 hover:text-[#1769AA] hover:bg-slate-100/80'
                  : 'text-slate-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <SearchCheck className="h-4 w-4" />
              <span>متابعة الطلب</span>
            </Link>
          </nav>

          {/* Primary CTA & Mobile Menu Toggle */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleNavClick('#fields')}
              className={`hidden sm:inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all shadow-sm ${
                registration.isOpen
                  ? 'bg-[#18A6A6] text-white hover:bg-[#138f8f] shadow-[#18A6A6]/25'
                  : 'bg-[#1769AA] text-white hover:bg-[#13568c]'
              }`}
            >
              <span>{registration.isOpen ? 'ابدأ التسجيل' : 'تصفح المجالات'}</span>
              <ArrowLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className={`lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                useLightHeader
                  ? 'text-[#10243A] hover:bg-slate-100'
                  : 'text-white hover:bg-white/10'
              }`}
              aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200/80 bg-white shadow-xl gp-animate-in">
          <div className="mx-auto max-w-7xl px-4 py-4 space-y-1.5">
            {NAV_LINKS.map((item) => (
              <button
                key={item.hash}
                type="button"
                onClick={() => handleNavClick(item.hash)}
                className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-right text-base font-medium text-slate-700 hover:bg-slate-50 hover:text-[#1769AA]"
              >
                <span>{item.label}</span>
              </button>
            ))}
            <Link
              to="/fields"
              className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-base font-medium text-slate-700 hover:bg-slate-50 hover:text-[#1769AA]"
            >
              <span>جميع مجالات التدريب</span>
            </Link>
            <Link
              to="/track"
              className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-base font-medium text-slate-700 hover:bg-slate-50 hover:text-[#1769AA]"
            >
              <SearchCheck className="h-4 w-4" />
              <span>متابعة حالة الطلب</span>
            </Link>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleNavClick('#fields')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18A6A6] px-5 py-3.5 text-base font-bold text-white hover:bg-[#138f8f]"
              >
                <span>{registration.isOpen ? 'ابدأ التسجيل الآن' : 'استكشف المجالات'}</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
