import { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Plus,
  Power,
  Trash2,
  Users,
} from 'lucide-react';
import { FieldFormModal } from '../../components/admin/FieldFormModal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { FieldsGridSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { usePlatform } from '../../context/PlatformContext';
import { adminApi } from '../../services/adminApi';
import type { TrainingField } from '../../types';
import { FieldIcon } from '../../utils/icons';

export function AdminFieldsPage() {
  const { showToast } = useToast();
  const { refresh: refreshPublicPlatform } = usePlatform();

  const [fields, setFields] = useState<TrainingField[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingField, setEditingField] = useState<TrainingField | null>(null);
  const [deletingField, setDeletingField] = useState<TrainingField | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFields = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getFields();
      setFields(res.fields);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل مجالات التدريب', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  const handleSaveField = async (payload: {
    name: string;
    slug?: string;
    short_description: string;
    icon_name: string;
    image_url?: string;
    is_active: boolean;
    sort_order: number;
  }) => {
    if (editingField) {
      await adminApi.updateField(editingField.id, payload);
      showToast('تم تحديث المجال التدريبي بنجاح', 'success');
    } else {
      await adminApi.createField(payload);
      showToast('تمت إضافة المجال التدريبي بنجاح', 'success');
    }
    await Promise.all([loadFields(), refreshPublicPlatform()]);
  };

  const handleToggle = async (field: TrainingField) => {
    try {
      const res = await adminApi.toggleField(field.id);
      setFields((prev) =>
        prev.map((f) => (f.id === field.id ? { ...f, is_active: res.is_active } : f))
      );
      showToast(
        res.is_active === 1
          ? `تم تفعيل مجال "${field.name}"`
          : `تم إيقاف مجال "${field.name}"`,
        'success'
      );
      refreshPublicPlatform();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تغيير حالة المجال', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deletingField) return;
    setDeleting(true);
    try {
      await adminApi.deleteField(deletingField.id);
      showToast(`تم حذف مجال "${deletingField.name}"`, 'success');
      setDeletingField(null);
      await Promise.all([loadFields(), refreshPublicPlatform()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف المجال', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            إدارة مجالات التدريب
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            إضافة وتعديل وتفعيل أو إيقاف المجالات التدريبية المتاحة في المنصة
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingField(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#18A6A6] hover:bg-[#138f8f] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors"
        >
          <Plus className="h-5 w-5" />
          <span>إضافة مجال جديد</span>
        </button>
      </div>

      {loading ? (
        <FieldsGridSkeleton count={6} />
      ) : fields.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
          <p className="font-bold text-slate-700 dark:text-slate-200">
            لا توجد مجالات تدريبية مضافة بعد.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {fields.map((field) => {
            const active = field.is_active === 1;
            return (
              <div
                key={field.id}
                className={`rounded-2xl border bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col justify-between transition-all ${
                  active
                    ? 'border-slate-200 dark:border-slate-800'
                    : 'border-amber-200/80 dark:border-amber-500/30 opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      {field.image_url ? (
                        <img
                          src={field.image_url}
                          alt={field.name}
                          className="h-12 w-12 rounded-xl object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1769AA]/12 text-[#1769AA] dark:text-sky-400">
                          <FieldIcon name={field.icon_name} className="h-6 w-6" />
                        </div>
                      )}
                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          {field.name}
                        </h3>
                        <span className="text-[11px] font-mono text-slate-400" dir="ltr">
                          #{field.id} • {field.slug}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                          : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                      }`}
                    >
                      {active ? 'نشط' : 'موقوف'}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                    {field.short_description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <Users className="h-4 w-4 text-[#18A6A6]" />
                    <span>{field.registrations_count ?? 0} مسجل</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggle(field)}
                      title={active ? 'إيقاف المجال' : 'تفعيل المجال'}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{active ? 'إيقاف' : 'تفعيل'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingField(field);
                        setModalOpen(true);
                      }}
                      title="تعديل"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 dark:bg-sky-500/15 text-[#1769AA] dark:text-sky-300 hover:bg-[#1769AA] hover:text-white transition-colors"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingField(field)}
                      title="حذف"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <FieldFormModal
        open={modalOpen}
        field={editingField}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveField}
      />

      <ConfirmModal
        open={Boolean(deletingField)}
        title="تأكيد حذف المجال التدريبي"
        message={
          deletingField
            ? `هل أنت متأكد من حذف مجال "${deletingField.name}"؟ ملاحظة: لا يمكن حذف المجال إذا كان مرتبطاً بطلبات تسجيل حالية.`
            : ''
        }
        confirmLabel="حذف المجال"
        loading={deleting}
        onCancel={() => setDeletingField(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
