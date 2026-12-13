import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Search, User, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { AdminRegistrationItem } from '../../types';
import { getStatusMeta } from '../../utils/formatters';

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickSearchModal({ open, onClose }: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AdminRegistrationItem[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await adminApi.getRegistrations({ search: q, page_size: 6 });
        setResults(res.registrations);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[75] flex items-start justify-center bg-slate-950/60 backdrop-blur-xs pt-20 px-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden gp-animate-in">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <Search className="h-5 w-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم، رقم الطلب، رقم الهاتف، أو الجامعة..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-[#1769AA]" />}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {!query.trim() ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              ابدأ بكتابة اسم المشارك أو رقم الطلب للوصول السريع إلى تفاصيله.
            </div>
          ) : !loading && results.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد نتائج مطابقة لـ &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/admin/registrations/${item.id}`);
                }}
                className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-right hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1769AA]/10 text-[#1769AA] dark:text-sky-400">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.full_name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      <span className="font-mono" dir="ltr">
                        {item.request_number}
                      </span>{' '}
                      • {item.training_field_name} • {item.university}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      getStatusMeta(item.status).badgeClass
                    }`}
                  >
                    {getStatusMeta(item.status).label}
                  </span>
                  <ArrowLeft className="h-4 w-4 text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
