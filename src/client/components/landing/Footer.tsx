import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, Shield } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { BrandLogo } from '../common/BrandLogo';

export function Footer() {
  const {
    data: { branding, contact },
  } = usePlatform();

  return (
    <footer className="bg-[#0B192B] text-slate-300 border-t border-white/10 no-print">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand & Summary */}
          <div className="lg:col-span-5 space-y-4">
            <BrandLogo variant="dark" showTagline />
            <p className="text-sm leading-relaxed text-slate-400 max-w-md pt-1">
              {branding.site_description}
            </p>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-display text-base font-bold text-white">روابط التنقل</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/#hero" className="hover:text-[#5EEAD4] transition-colors">
                  الرئيسية
                </Link>
              </li>
              <li>
                <Link to="/#about" className="hover:text-[#5EEAD4] transition-colors">
                  عن المنصة
                </Link>
              </li>
              <li>
                <Link to="/fields" className="hover:text-[#5EEAD4] transition-colors">
                  مجالات التدريب
                </Link>
              </li>
              <li>
                <Link to="/track" className="hover:text-[#5EEAD4] transition-colors">
                  متابعة حالة الطلب
                </Link>
              </li>
              <li>
                <Link to="/#faq" className="hover:text-[#5EEAD4] transition-colors">
                  الأسئلة الشائعة
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Legal */}
          <div className="lg:col-span-4 space-y-4">
            <h3 className="font-display text-base font-bold text-white">التواصل والسياسات</h3>
            <ul className="space-y-3 text-sm">
              {contact.contact_email && (
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-[#18A6A6] shrink-0" />
                  <a
                    href={`mailto:${contact.contact_email}`}
                    className="hover:text-white transition-colors"
                    dir="ltr"
                  >
                    {contact.contact_email}
                  </a>
                </li>
              )}
              {contact.contact_phone && (
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 text-[#18A6A6] shrink-0" />
                  <span dir="ltr">{contact.contact_phone}</span>
                </li>
              )}
              {contact.contact_address && (
                <li className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#18A6A6] shrink-0" />
                  <span>{contact.contact_address}</span>
                </li>
              )}
            </ul>

            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <Link to="/privacy" className="hover:text-white transition-colors">
                سياسة الخصوصية
              </Link>
              <span>•</span>
              <Link to="/terms" className="hover:text-white transition-colors">
                شروط الاستخدام
              </Link>
              <span>•</span>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1 hover:text-[#5EEAD4] transition-colors"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>بوابة الإدارة</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {branding.site_name_ar} ({branding.site_name_en}). جميع الحقوق
            محفوظة.
          </p>
          <p className="text-slate-500">{branding.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
