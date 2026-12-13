import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { TrainingField } from '../../types';
import { AVAILABLE_FIELD_ICONS, FieldIcon } from '../../utils/icons';

interface FieldFormModalProps {
  open: boolean;
  field: TrainingField | null;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    slug?: string;
    short_description: string;
    icon_name: string;
    image_url?: string;
    is_active: boolean;
    sort_order: number;
  }) => Promise<void>;
}

export function FieldFormModal({ open, field, onClose, onSave }: FieldFormModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [iconName, setIconName] = useState('Laptop');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (field) {
      setName(field.name);
      setSlug(field.slug);
      setShortDescription(field.short_description);
      setIconName(field.icon_name || 'Laptop');
      setImageUrl(field.image_url || '');
      setSortOrder(field.sort_order ?? 0);
      setIsActive(field.is_active === 1);
    } else {
      setName('');
      setSlug('');
      setShortDescription('');
      setIconName('Laptop');
      setImageUrl('');
      setSortOrder(0);
      setIsActive(true);
    }
  }, [open, field]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('يرجى إدخال اسم المجال التدريبي');
      return;
    }
    if (shortDescription.trim().length < 5) {
      setError('يرجى إدخال وصف مختصر للمجال (5 أحرف على الأقل)');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        slug: slug.trim() || undefined,
        short_description: shortDescription.trim(),
        icon_name: iconName,
        image_url: imageUrl.trim() || undefined,
        is_active: isActive,
        sort_order: Number(sortOrder) || 0,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المجال');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl gp-animate-in">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {field ? 'تعديل المجال التدريبي' : 'إضافة مجال تدريبي جديد'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-500/15 dark:border-rose-500/30 p-3.5 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                اسم المجال *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: هندسة السحابة"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                المعرف المختصر (Slug - اختياري)
              </label>
              <input
                type="text"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="cloud-engineering"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-left text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              الوصف المختصر للمجال *
            </label>
            <textarea
              rows={3}
              required
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="اكتب وصفاً موجزاً يوضح محاور ومهارات هذا المجال..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-2">
              أيقونة المجال
            </label>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {AVAILABLE_FIELD_ICONS.map((icon) => {
                const selected = iconName === icon.name;
                return (
                  <button
                    key={icon.name}
                    type="button"
                    title={icon.label}
                    onClick={() => setIconName(icon.name)}
                    className={`flex h-11 items-center justify-center rounded-xl border transition-all ${
                      selected
                        ? 'border-[#1769AA] bg-[#1769AA] text-white shadow-sm'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#1769AA]'
                    }`}
                  >
                    <FieldIcon name={icon.name} className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                رابط صورة مخصصة (اختياري)
              </label>
              <input
                type="url"
                dir="ltr"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-left text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                ترتيب الظهور
              </label>
              <input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 cursor-pointer">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                تفعيل المجال للتسجيل
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                عند الإيقاف، يختفي المجال من قائمة التسجيل المتاحة مع الاحتفاظ بالسجلات السابقة
              </div>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-5 w-5 rounded accent-[#18A6A6]"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1769AA] hover:bg-[#13568c] px-6 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{field ? 'حفظ التعديلات' : 'إضافة المجال'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
