import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Filter,
  Inbox,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { RegistrationEditModal } from '../../components/admin/RegistrationEditModal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { adminApi } from '../../services/adminApi';
import type {
  AdminRegistrationItem,
  RegistrationStatus,
  TrainingField,
} from '../../types';
import {
  exportRegistrationsToCsv,
  exportRegistrationsToExcel,
} from '../../utils/exportUtils';
import {
  formatDateTimeAr,
  formatDisplayPhone,
  formatGender,
  getStatusMeta,
} from '../../utils/formatters';

export function AdminRegistrationsPage() {
  const { showToast } = useToast();

  const [registrations, setRegistrations] = useState<AdminRegistrationItem[]>([]);
  const [fields, setFields] = useState<TrainingField[]>([]);
  const [universities, setUniversities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Filter & Sort state
  const [search, setSearch] = useState('');
  const [fieldId, setFieldId] = useState('');
  const [university, setUniversity] = useState('');
  const [gender, setGender] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 15,
    total: 0,
    totalPages: 1,
  });

  // Modals
  const [editingItem, setEditingItem] = useState<AdminRegistrationItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<AdminRegistrationItem | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const hasLoadedOnceRef = useRef(false);
  const requestSeqRef = useRef(0);
  const prevSearchRef = useRef(search);

  const loadFields = useCallback(async () => {
    try {
      const res = await adminApi.getFields();
      setFields(res.fields);
    } catch {
      // ignore
    }
  }, []);

  const loadRegistrations = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    if (!hasLoadedOnceRef.current) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      const res = await adminApi.getRegistrations({
        search: search.trim() || undefined,
        field_id: fieldId || undefined,
        university: university || undefined,
        gender: gender || undefined,
        status: status || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: 15,
      });
      if (seq !== requestSeqRef.current) return;
      hasLoadedOnceRef.current = true;
      setRegistrations(res.registrations);
      setPagination(res.pagination);
      setUniversities(res.universities);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      showToastRef.current(
        err instanceof Error ? err.message : 'تعذر تحميل المسجلين',
        'error'
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [
    search,
    fieldId,
    university,
    gender,
    status,
    dateFrom,
    dateTo,
    sortBy,
    sortDir,
    page,
  ]);

  useEffect(() => {
    void loadFields();
  }, [loadFields]);

  useEffect(() => {
    const searchChanged = prevSearchRef.current !== search;
    prevSearchRef.current = search;

    if (!searchChanged) {
      void loadRegistrations();
      return () => {
        requestSeqRef.current += 1;
      };
    }

    const timer = setTimeout(() => {
      void loadRegistrations();
    }, 220);
    return () => {
      clearTimeout(timer);
      requestSeqRef.current += 1;
    };
  }, [loadRegistrations, search]);

  const resetFilters = () => {
    setSearch('');
    setFieldId('');
    setUniversity('');
    setGender('');
    setStatus('');
    setDateFrom('');
    setDateTo('');
    setSortBy('created_at');
    setSortDir('desc');
    setPage(1);
  };

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleEditSave = async (
    id: number,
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
    await adminApi.updateRegistration(id, payload);
    showToast('تم تحديث بيانات المشارك بنجاح', 'success');
    await loadRegistrations();
  };

  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    setDeletingLoading(true);
    try {
      await adminApi.deleteRegistration(deletingItem.id);
      showToast(`تم حذف طلب ${deletingItem.full_name}`, 'success');
      setDeletingItem(null);
      await loadRegistrations();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف التسجيل', 'error');
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleExport = async (type: 'csv' | 'xlsx') => {
    setExporting(true);
    try {
      const res = await adminApi.getRegistrations({
        search: search.trim() || undefined,
        field_id: fieldId || undefined,
        university: university || undefined,
        gender: gender || undefined,
        status: status || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        export: true,
      });

      if (res.registrations.length === 0) {
        showToast('لا توجد بيانات مطابقة للتصدير', 'info');
        return;
      }

      if (type === 'csv') {
        exportRegistrationsToCsv(res.registrations, 'global-platform-registrations');
      } else {
        await exportRegistrationsToExcel(res.registrations, 'global-platform-registrations');
      }
      showToast('تم تصدير البيانات بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تصدير البيانات', 'error');
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = Boolean(
    search || fieldId || university || gender || status || dateFrom || dateTo
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            إدارة المسجلين
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            إجمالي النتائج: <strong className="text-[#1769AA]">{pagination.total}</strong> طلب
            مسجل
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            <Download className="h-4 w-4 text-[#1769AA]" />
            <span>تصدير CSV</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#18A6A6] hover:bg-[#138f8f] px-4 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>تصدير Excel</span>
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <Filter className="h-4 w-4 text-[#1769AA]" />
            <span>البحث والتصفية</span>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              <span>مسح التصفية</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative sm:col-span-2">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث بالاسم، رقم الطلب، الهاتف، البريد، التخصص..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 pr-10 pl-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
            />
          </div>

          {/* Field Filter */}
          <select
            value={fieldId}
            onChange={(e) => {
              setFieldId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
          >
            <option value="">جميع مجالات التدريب</option>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          {/* University Filter */}
          <select
            value={university}
            onChange={(e) => {
              setUniversity(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
          >
            <option value="">جميع الجامعات</option>
            {universities.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          {/* Gender Filter */}
          <select
            value={gender}
            onChange={(e) => {
              setGender(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
          >
            <option value="">كلا الجنسين</option>
            <option value="male">ذكر</option>
            <option value="female">أنثى</option>
          </select>

          {/* Status Filter */}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
          >
            <option value="">جميع حالات الطلب</option>
            <option value="pending">قيد المراجعة</option>
            <option value="approved">مقبول</option>
            <option value="waitlisted">قائمة الانتظار</option>
            <option value="rejected">مرفوض</option>
          </select>

          {/* Date From */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 shrink-0">من:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
            />
          </div>

          {/* Date To */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 shrink-0">إلى:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        {refreshing && !loading && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-[#1769AA]/20 bg-white/95 dark:bg-slate-800/95 px-3 py-1 text-[11px] font-bold text-[#1769AA] dark:text-[#18A6A6] shadow-xs backdrop-blur-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>جاري التحديث...</span>
          </div>
        )}
        {loading ? (
          <TableSkeleton rows={8} />
        ) : registrations.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
              <Inbox className="h-8 w-8" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {hasFilters ? 'لا توجد نتائج مطابقة للتصفية' : 'لا توجد طلبات تسجيل بعد'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {hasFilters
                ? 'جرب تعديل كلمات البحث أو مسح الفلاتر لعرض جميع المسجلين.'
                : 'ستظهر بيانات المشاركين هنا فور استلام الطلبات من بوابة التسجيل.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm whitespace-nowrap">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-3.5 font-bold">#</th>
                    <th className="px-3 py-3.5 font-bold">
                      <button
                        type="button"
                        onClick={() => handleSort('request_number')}
                        className="inline-flex items-center gap-1 hover:text-[#1769AA]"
                      >
                        <span>رقم الطلب</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-3 py-3.5 font-bold">
                      <button
                        type="button"
                        onClick={() => handleSort('full_name')}
                        className="inline-flex items-center gap-1 hover:text-[#1769AA]"
                      >
                        <span>اسم المشارك</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-3 py-3.5 font-bold">
                      <button
                        type="button"
                        onClick={() => handleSort('university')}
                        className="inline-flex items-center gap-1 hover:text-[#1769AA]"
                      >
                        <span>الجامعة</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-3 py-3.5 font-bold">الجنس</th>
                    <th className="px-3 py-3.5 font-bold">التخصص</th>
                    <th className="px-3 py-3.5 font-bold">
                      <button
                        type="button"
                        onClick={() => handleSort('field_name')}
                        className="inline-flex items-center gap-1 hover:text-[#1769AA]"
                      >
                        <span>مجال التدريب</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-3 py-3.5 font-bold">رقم الهاتف</th>
                    <th className="px-3 py-3.5 font-bold">البريد الإلكتروني</th>
                    <th className="px-3 py-3.5 font-bold">
                      <button
                        type="button"
                        onClick={() => handleSort('created_at')}
                        className="inline-flex items-center gap-1 hover:text-[#1769AA]"
                      >
                        <span>تاريخ التسجيل</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-3 py-3.5 font-bold">حالة الطلب</th>
                    <th className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-800 px-3 py-3.5 font-bold text-center border-r border-slate-200/80 dark:border-slate-700">
                      الإجراءات
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {registrations.map((row, idx) => {
                    const serial = (pagination.page - 1) * pagination.pageSize + idx + 1;
                    const statusMeta = getStatusMeta(row.status);
                    return (
                      <tr
                        key={row.id}
                        className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-3 py-3 text-slate-400 font-mono text-xs">{serial}</td>
                        <td
                          className="px-3 py-3 font-mono text-xs font-bold text-[#1769AA] dark:text-sky-400"
                          dir="ltr"
                        >
                          {row.request_number}
                        </td>
                        <td className="px-3 py-3 font-bold text-slate-900 dark:text-white">
                          {row.full_name}
                        </td>
                        <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                          {row.university}
                        </td>
                        <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                          {formatGender(row.gender)}
                        </td>
                        <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                          {row.major}
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-800 dark:text-slate-200">
                          {row.training_field_name}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-slate-700 dark:text-slate-300" dir="ltr">
                          {formatDisplayPhone(row.phone)}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400" dir="ltr">
                          {row.email || '—'}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {formatDateTimeAr(row.created_at)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 px-3 py-3 border-r border-slate-100 dark:border-slate-800">
                          <div className="flex items-center justify-center gap-1.5">
                            <Link
                              to={`/admin/registrations/${row.id}`}
                              title="عرض التفاصيل"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#1769AA] hover:text-white transition-colors"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            <button
                              type="button"
                              title="تعديل البيانات"
                              onClick={() => setEditingItem(row)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 dark:bg-sky-500/15 text-[#1769AA] dark:text-sky-300 hover:bg-[#1769AA] hover:text-white transition-colors"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="حذف الطلب"
                              onClick={() => setDeletingItem(row)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  صفحة {pagination.page} من {pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold disabled:opacity-40"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold disabled:opacity-40"
                  >
                    التالي
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <RegistrationEditModal
        open={Boolean(editingItem)}
        registration={editingItem}
        fields={fields}
        onClose={() => setEditingItem(null)}
        onSave={handleEditSave}
      />

      <ConfirmModal
        open={Boolean(deletingItem)}
        title="تأكيد حذف التسجيل"
        message={
          deletingItem
            ? `هل أنت متأكد من حذف طلب المشارك "${deletingItem.full_name}" (${deletingItem.request_number})؟ لا يمكن التراجع عن هذا الإجراء.`
            : ''
        }
        confirmLabel="حذف نهائي"
        loading={deletingLoading}
        onCancel={() => setDeletingItem(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
