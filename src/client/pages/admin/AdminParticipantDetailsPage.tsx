import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calendar,
  Edit3,
  FileText,
  GraduationCap,
  Layers,
  Mail,
  Phone,
  Printer,
  Trash2,
  User,
} from 'lucide-react';
import type { AdminOutletContext } from '../../components/admin/AdminLayout';
import { RegistrationEditModal } from '../../components/admin/RegistrationEditModal';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { adminApi } from '../../services/adminApi';
import type {
  AdminRegistrationItem,
  RegistrationStatus,
  TrainingField,
} from '../../types';
import {
  formatDateTimeAr,
  formatDisplayPhone,
  formatGender,
  getStatusMeta,
} from '../../utils/formatters';

export function AdminParticipantDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const outletCtx = useOutletContext<AdminOutletContext | undefined>();

  const [record, setRecord] = useState<AdminRegistrationItem | null>(null);
  const [fields, setFields] = useState<TrainingField[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const refreshNotificationsRef = useRef(outletCtx?.refreshNotifications);
  refreshNotificationsRef.current = outletCtx?.refreshNotifications;
  const loadedIdRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadData = useCallback(async () => {
    if (!id) return;
    const seq = ++requestSeqRef.current;
    if (loadedIdRef.current !== id) {
      setLoading(true);
    }
    try {
      const [regRes, fieldsRes] = await Promise.all([
        adminApi.getRegistration(id, true),
        adminApi.getFields(),
      ]);
      if (seq !== requestSeqRef.current) return;
      loadedIdRef.current = id;
      setRecord(regRes.registration);
      setFields(fieldsRes.fields);
      void refreshNotificationsRef.current?.();
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      showToastRef.current(
        err instanceof Error ? err.message : 'تعذر تحميل بيانات المشارك',
        'error'
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    void loadData();
    return () => {
      requestSeqRef.current += 1;
    };
  }, [loadData]);

  const handleEditSave = async (
    regId: number,
    payload: {
      full_name: string;
      university: string;
      gender: 'male' | 'female';
      major: string;
      phone: string;
      email: string;
      bio: string;
      training_field_id: number;
      status: RegistrationStatus;
      admin_notes: string;
    }
  ) => {
    const res = await adminApi.updateRegistration(regId, payload);
    setRecord(res.registration);
    showToast('تم تحديث بيانات المشارك بنجاح', 'success');
  };

  const handleDelete = async () => {
    if (!record) return;
    setDeleting(true);
    try {
      await adminApi.deleteRegistration(record.id);
      showToast('تم حذف الطلب بنجاح', 'success');
      navigate('/admin/registrations', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف الطلب', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-64" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (!record) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="font-bold text-slate-800 dark:text-white">طلب التسجيل غير موجود</p>
        <Link
          to="/admin/registrations"
          className="mt-4 inline-block rounded-xl bg-[#1769AA] px-5 py-2.5 text-xs font-bold text-white"
        >
          العودة إلى المسجلين
        </Link>
      </div>
    );
  }

  const statusMeta = getStatusMeta(record.status);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <Link
          to="/admin/registrations"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-[#1769AA]"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى جدول المسجلين</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Printer className="h-4 w-4 text-[#1769AA]" />
            <span>طباعة تفاصيل المشارك</span>
          </button>

          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1769AA] hover:bg-[#13568c] px-4 py-2.5 text-xs font-bold text-white"
          >
            <Edit3 className="h-4 w-4" />
            <span>تعديل البيانات</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white"
          >
            <Trash2 className="h-4 w-4" />
            <span>حذف</span>
          </button>
        </div>
      </div>

      {/* Print-only Institutional Header */}
      <div className="hidden print-only border-b border-slate-300 pb-4 mb-6">
        <div className="flex items-center justify-between">
          <BrandLogo variant="light" showTagline />
          <div className="text-left text-xs text-slate-600">
            <div>بطاقة ملف مشارك</div>
            <div className="font-mono font-bold mt-0.5">{record.request_number}</div>
          </div>
        </div>
      </div>

      {/* Main Dossier Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden print-card">
        {/* Banner */}
        <div className="bg-gradient-to-l from-[#10243A] to-[#1769AA] px-6 sm:px-8 py-6 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 border border-white/20">
              <User className="h-8 w-8 text-[#5EEAD4]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-2xl font-extrabold">{record.full_name}</h1>
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <p className="mt-1 text-sm text-teal-200 font-medium">
                المجال المختار: {record.training_field_name}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-2.5 text-left">
            <div className="text-[11px] text-slate-300">رقم الطلب</div>
            <div className="font-mono text-lg font-extrabold" dir="ltr">
              {record.request_number}
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div className="p-6 sm:p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white border-b border-slate-200/70 dark:border-slate-700 pb-2.5">
                البيانات الشخصية والتواصل
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-2">
                    <User className="h-4 w-4 text-[#1769AA]" />
                    <span>الجنس</span>
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatGender(record.gender)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Phone className="h-4 w-4 text-[#1769AA]" />
                    <span>رقم الهاتف</span>
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                    {formatDisplayPhone(record.phone)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Mail className="h-4 w-4 text-[#1769AA]" />
                    <span>البريد الإلكتروني</span>
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white" dir="ltr">
                    {record.email || 'لم يتم الإدخال'}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white border-b border-slate-200/70 dark:border-slate-700 pb-2.5">
                البيانات الأكاديمية والتدريب
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#18A6A6]" />
                    <span>الجامعة</span>
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {record.university}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-[#18A6A6]" />
                    <span>التخصص</span>
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">{record.major}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#18A6A6]" />
                    <span>المجال المختار</span>
                  </span>
                  <span className="font-bold text-[#1769AA] dark:text-sky-400">
                    {record.training_field_name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#18A6A6]" />
                    <span>تاريخ التسجيل</span>
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {formatDateTimeAr(record.created_at)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bio */}
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2.5 flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#1769AA]" />
              <span>الوصف التعريفي للمشارك</span>
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {record.bio || 'لم يقم المشارك بإضافة وصف تعريفي.'}
            </p>
          </div>

          {/* Admin Notes */}
          {record.admin_notes && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-5">
              <h2 className="font-display text-sm font-bold text-amber-900 dark:text-amber-300 mb-1.5">
                ملاحظات الإدارة
              </h2>
              <p className="text-sm text-amber-800 dark:text-amber-200 whitespace-pre-line">
                {record.admin_notes}
              </p>
            </div>
          )}
        </div>
      </div>

      <RegistrationEditModal
        open={editOpen}
        registration={record}
        fields={fields}
        onClose={() => setEditOpen(false)}
        onSave={handleEditSave}
      />

      <ConfirmModal
        open={deleteOpen}
        title="تأكيد حذف المشارك"
        message={`هل أنت متأكد من حذف طلب "${record.full_name}" (${record.request_number})؟`}
        confirmLabel="حذف نهائي"
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
