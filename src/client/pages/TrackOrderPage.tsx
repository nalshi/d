import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Hash,
  Loader2,
  Phone,
  SearchCheck,
} from 'lucide-react';
import { Footer } from '../components/landing/Footer';
import { Navbar } from '../components/landing/Navbar';
import { ApiError } from '../services/api';
import { publicApi, type TrackOrderResponse } from '../services/publicApi';
import { formatDateTimeAr, getStatusMeta } from '../utils/formatters';
import {
  extractYemenLocalPhone,
  formatYemenPhoneFull,
  isValidYemenLocalPhone,
} from '../utils/validation';

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const [requestNumber, setRequestNumber] = useState(searchParams.get('request') || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackOrderResponse['registration'] | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    const req = requestNumber.trim().toUpperCase();
    const localPhone = extractYemenLocalPhone(phone);

    if (!req) {
      setError('يرجى إدخال رقم الطلب المرجعي');
      return;
    }
    if (!isValidYemenLocalPhone(localPhone)) {
      setError('يرجى إدخال رقم الهاتف المسجل بشكل صحيح (9 أرقام تبدأ بـ 7)');
      return;
    }

    setLoading(true);
    try {
      const res = await publicApi.trackOrder(req, formatYemenPhoneFull(localPhone));
      setResult(res.registration);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'تعذر التحقق من الطلب، يرجى المحاولة مرة أخرى'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <Navbar solid />

      <section className="pt-28 pb-12 bg-gradient-to-br from-[#10243A] to-[#1769AA] text-white">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 border border-white/15">
            <SearchCheck className="h-7 w-7 text-[#5EEAD4]" />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">متابعة حالة الطلب</h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-200">
            أدخل رقم الطلب ورقم الهاتف المسجل للاطلاع على حالة طلبك في المنصة العالمية.
          </p>
        </div>
      </section>

      <main className="flex-1 py-12">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5"
          >
            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3 text-sm text-rose-800">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="track-req" className="block text-sm font-bold text-[#10243A] mb-2">
                رقم الطلب
              </label>
              <div className="relative">
                <Hash className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="track-req"
                  type="text"
                  dir="ltr"
                  value={requestNumber}
                  onChange={(e) => setRequestNumber(e.target.value)}
                  placeholder="GP-2026-00001"
                  className="w-full rounded-xl border border-slate-200 pr-10 pl-4 py-3.5 text-sm font-mono uppercase text-right text-[#10243A] focus:border-[#1769AA] focus:outline-none focus:ring-2 focus:ring-[#1769AA]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="track-phone" className="block text-sm font-bold text-[#10243A] mb-2">
                رقم الهاتف المسجل
              </label>
              <div
                dir="ltr"
                className="flex items-stretch rounded-xl border border-slate-200 overflow-hidden focus-within:border-[#1769AA] focus-within:ring-2 focus-within:ring-[#1769AA]/15"
              >
                <span className="inline-flex items-center gap-1.5 bg-[#F4F7FA] px-3.5 text-sm font-bold text-[#10243A] border-r border-slate-200">
                  <Phone className="h-4 w-4 text-[#1769AA]" />
                  <span>+967</span>
                </span>
                <input
                  id="track-phone"
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(extractYemenLocalPhone(e.target.value))}
                  placeholder="771234567"
                  className="w-full px-3.5 py-3.5 text-sm text-[#10243A] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#10243A] hover:bg-[#1769AA] px-6 py-4 text-sm font-bold text-white transition-colors disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>جاري البحث...</span>
                </>
              ) : (
                <>
                  <SearchCheck className="h-5 w-5" />
                  <span>استعلام عن الطلب</span>
                </>
              )}
            </button>
          </form>

          {result && (
            <div className="mt-6 rounded-3xl border border-[#18A6A6]/35 bg-white p-6 sm:p-8 shadow-sm gp-animate-in">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-6 w-6 text-[#18A6A6]" />
                  <div>
                    <div className="text-xs text-slate-500">رقم الطلب</div>
                    <div className="font-mono text-lg font-extrabold text-[#10243A]" dir="ltr">
                      {result.request_number}
                    </div>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-bold ${
                    getStatusMeta(result.status).badgeClass
                  }`}
                >
                  {getStatusMeta(result.status).label}
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500 mb-0.5">اسم المشارك</dt>
                  <dd className="font-bold text-[#10243A]">{result.full_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 mb-0.5">المجال التدريبي</dt>
                  <dd className="font-bold text-[#1769AA]">{result.training_field_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 mb-0.5">الجامعة والتخصص</dt>
                  <dd className="font-medium text-slate-700">
                    {result.university} — {result.major}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 mb-0.5">تاريخ التقديم</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span>{formatDateTimeAr(result.created_at)}</span>
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
