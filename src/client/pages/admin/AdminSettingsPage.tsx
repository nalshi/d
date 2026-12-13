import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  HelpCircle,
  KeyRound,
  LayoutTemplate,
  Loader2,
  Mail,
  Palette,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/Toast';
import { usePlatform } from '../../context/PlatformContext';
import { adminApi } from '../../services/adminApi';
import type { FaqItem, PillarItem, PlatformSettingsMap } from '../../types';

type SettingsTab = 'branding' | 'content' | 'contact' | 'faqs' | 'security';

export function AdminSettingsPage() {
  const { showToast } = useToast();
  const { refresh: refreshPublicPlatform } = usePlatform();

  const [tab, setTab] = useState<SettingsTab>('branding');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [settings, setSettings] = useState<PlatformSettingsMap | null>(null);
  const [pillars, setPillars] = useState<PillarItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);

  // FAQ form state
  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [faqOrder, setFaqOrder] = useState(0);
  const [faqActive, setFaqActive] = useState(true);
  const [faqSaving, setFaqSaving] = useState(false);
  const [deletingFaq, setDeletingFaq] = useState<FaqItem | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getSettings();
      setSettings(res.settings);
      setFaqs(res.faqs);
      try {
        const parsed = JSON.parse(res.settings.about_pillars);
        setPillars(Array.isArray(parsed) ? parsed : []);
      } catch {
        setPillars([]);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل الإعدادات', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateField = <K extends keyof PlatformSettingsMap>(
    key: K,
    val: PlatformSettingsMap[K]
  ) => {
    setSettings((prev) => (prev ? { ...prev, [key]: val } : prev));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const payload: Partial<PlatformSettingsMap> = {
        ...settings,
        about_pillars: JSON.stringify(pillars),
      };
      const res = await adminApi.updateSettings(payload);
      setSettings(res.settings);
      showToast('تم حفظ إعدادات المنصة وتحديث الهوية بنجاح', 'success');
      await refreshPublicPlatform();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openFaqModal = (item: FaqItem | null) => {
    setEditingFaq(item);
    if (item) {
      setFaqQuestion(item.question);
      setFaqAnswer(item.answer);
      setFaqOrder(item.sort_order);
      setFaqActive(item.is_active !== 0);
    } else {
      setFaqQuestion('');
      setFaqAnswer('');
      setFaqOrder(faqs.length + 1);
      setFaqActive(true);
    }
    setFaqModalOpen(true);
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    setFaqSaving(true);
    try {
      const payload = {
        question: faqQuestion.trim(),
        answer: faqAnswer.trim(),
        sort_order: Number(faqOrder) || 0,
        is_active: faqActive,
      };
      if (editingFaq) {
        await adminApi.updateFaq(editingFaq.id, payload);
        showToast('تم تحديث السؤال بنجاح', 'success');
      } else {
        await adminApi.createFaq(payload);
        showToast('تمت إضافة السؤال الشائع', 'success');
      }
      setFaqModalOpen(false);
      await Promise.all([loadAll(), refreshPublicPlatform()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ السؤال', 'error');
    } finally {
      setFaqSaving(false);
    }
  };

  const handleDeleteFaq = async () => {
    if (!deletingFaq) return;
    try {
      await adminApi.deleteFaq(deletingFaq.id);
      showToast('تم حذف السؤال الشائع', 'success');
      setDeletingFaq(null);
      await Promise.all([loadAll(), refreshPublicPlatform()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف السؤال', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('كلمتا المرور غير متطابقتين', 'error');
      return;
    }
    setPasswordSaving(true);
    try {
      await adminApi.changePassword(currentPassword, newPassword);
      showToast('تم تغيير كلمة المرور بنجاح', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور', 'error');
    } finally {
      setPasswordSaving(false);
    }
  };

  if (loading || !settings) {
    return <Skeleton className="h-[460px] w-full rounded-2xl" />;
  }

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'branding', label: 'الهوية والألوان', icon: Palette },
    { id: 'content', label: 'محتوى الصفحة الرئيسية', icon: LayoutTemplate },
    { id: 'contact', label: 'التواصل ورسائل التسجيل', icon: Mail },
    { id: 'faqs', label: 'الأسئلة الشائعة', icon: HelpCircle },
    { id: 'security', label: 'أمان الحساب', icon: KeyRound },
  ];

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          إعدادات المنصة
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          تخصيص الهوية البصرية، المحتوى التحريري، بيانات التواصل، والأسئلة الشائعة
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xs">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                active
                  ? 'bg-[#10243A] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Settings Form Tabs */}
      {tab !== 'faqs' && tab !== 'security' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6"
        >
          {tab === 'branding' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    اسم المنصة بالعربية
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.site_name_ar}
                    onChange={(e) => updateField('site_name_ar', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    اسم المنصة بالإنجليزية
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={settings.site_name_en}
                    onChange={(e) => updateField('site_name_en', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-left text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    الشعار النصي (Tagline)
                  </label>
                  <input
                    type="text"
                    value={settings.tagline}
                    onChange={(e) => updateField('tagline', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    رابط صورة الشعار (اختياري)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={settings.logo_url}
                    onChange={(e) => updateField('logo_url', e.target.value)}
                    placeholder="اتركه فارغاً لاستخدام الشعار الهندسي المدمج"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-left text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  الوصف العام للمنصة
                </label>
                <textarea
                  rows={3}
                  value={settings.site_description}
                  onChange={(e) => updateField('site_description', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-4 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  ألوان الهوية البصرية
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {(
                    [
                      { key: 'primary_color', label: 'اللون الأساسي (كحلي)' },
                      { key: 'secondary_color', label: 'اللون المؤسسي (أزرق)' },
                      { key: 'accent_color', label: 'اللون المميز (تركواز)' },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {item.label}
                        </div>
                        <div className="text-xs font-mono text-slate-400 mt-0.5" dir="ltr">
                          {settings[item.key]}
                        </div>
                      </div>
                      <input
                        type="color"
                        value={settings[item.key]}
                        onChange={(e) => updateField(item.key, e.target.value)}
                        className="h-10 w-14 cursor-pointer rounded-lg border border-slate-200 bg-transparent"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'content' && (
            <>
              <div>
                <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  العنوان الرئيسي (Hero Title)
                </label>
                <input
                  type="text"
                  value={settings.hero_title}
                  onChange={(e) => updateField('hero_title', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  الوصف الافتتاحي (Hero Subtitle)
                </label>
                <textarea
                  rows={3}
                  value={settings.hero_subtitle}
                  onChange={(e) => updateField('hero_subtitle', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-4 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    عنوان قسم التعريف بالمنصة
                  </label>
                  <input
                    type="text"
                    value={settings.about_title}
                    onChange={(e) => updateField('about_title', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    نص التعريف بالمنصة
                  </label>
                  <textarea
                    rows={3}
                    value={settings.about_description}
                    onChange={(e) => updateField('about_description', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-4 text-sm text-slate-900 dark:text-white focus:border-[#1769AA] focus:outline-none"
                  />
                </div>
              </div>

              {pillars.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    ركائز المنصة الثلاث
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {pillars.map((p, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5"
                      >
                        <input
                          type="text"
                          value={p.title}
                          onChange={(e) =>
                            setPillars((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: e.target.value } : item
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-bold"
                        />
                        <textarea
                          rows={3}
                          value={p.description}
                          onChange={(e) =>
                            setPillars((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, description: e.target.value } : item
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-2.5 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'contact' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    البريد الإلكتروني للتواصل
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={settings.contact_email}
                    onChange={(e) => updateField('contact_email', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-left text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    هاتف التواصل
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settings.contact_phone}
                    onChange={(e) => updateField('contact_phone', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-left text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    العنوان
                  </label>
                  <input
                    type="text"
                    value={settings.contact_address}
                    onChange={(e) => updateField('contact_address', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    عنوان رسالة نجاح التسجيل
                  </label>
                  <input
                    type="text"
                    value={settings.registration_success_title}
                    onChange={(e) => updateField('registration_success_title', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    نص رسالة نجاح التسجيل
                  </label>
                  <textarea
                    rows={3}
                    value={settings.registration_success_message}
                    onChange={(e) => updateField('registration_success_message', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-4 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    رسالة إغلاق التسجيل
                  </label>
                  <textarea
                    rows={2}
                    value={settings.registration_closed_message}
                    onChange={(e) => updateField('registration_closed_message', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-4 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </>
          )}

          <div className="pt-3 flex justify-end border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#10243A] to-[#1769AA] px-7 py-3 text-sm font-bold text-white shadow-md hover:brightness-110 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>حفظ الإعدادات</span>
            </button>
          </div>
        </form>
      )}

      {/* FAQs Management Tab */}
      {tab === 'faqs' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                إدارة الأسئلة الشائعة
              </h2>
              <p className="text-xs text-slate-500">تظهر في قسم الأسئلة الشائعة بالصفحة الرئيسية</p>
            </div>
            <button
              type="button"
              onClick={() => openFaqModal(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#18A6A6] hover:bg-[#138f8f] px-4 py-2.5 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة سؤال</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {faqs.map((faq) => (
              <div key={faq.id} className="py-4 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-slate-900 dark:text-white">
                      {faq.question}
                    </span>
                    {faq.is_active === 0 && (
                      <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                        مخفي
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{faq.answer}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openFaqModal(faq)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 dark:bg-sky-500/15 text-[#1769AA] dark:text-sky-300"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingFaq(faq)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security / Change Password Tab */}
      {tab === 'security' && (
        <form
          onSubmit={handleChangePassword}
          className="max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-5"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <KeyRound className="h-5 w-5 text-[#1769AA]" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              تغيير كلمة مرور المدير
            </h2>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              كلمة المرور الحالية
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              كلمة المرور الجديدة (8 أحرف على الأقل)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              تأكيد كلمة المرور الجديدة
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-4 py-3 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={passwordSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#10243A] hover:bg-[#1769AA] px-6 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {passwordSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <span>تحديث كلمة المرور</span>
          </button>
        </form>
      )}

      {/* FAQ Add/Edit Modal */}
      {faqModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveFaq}
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 gp-animate-in"
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {editingFaq ? 'تعديل السؤال الشائع' : 'إضافة سؤال شائع'}
            </h3>
            <div>
              <label className="block text-xs font-bold mb-1.5">السؤال *</label>
              <input
                type="text"
                required
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">الإجابة *</label>
              <textarea
                rows={4}
                required
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 p-3.5 text-sm"
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">الترتيب</label>
                <input
                  type="number"
                  value={faqOrder}
                  onChange={(e) => setFaqOrder(Number(e.target.value))}
                  className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={faqActive}
                  onChange={(e) => setFaqActive(e.target.checked)}
                  className="h-4 w-4 accent-[#18A6A6]"
                />
                <span>ظاهر في الموقع</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setFaqModalOpen(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={faqSaving}
                className="rounded-xl bg-[#1769AA] px-5 py-2 text-sm font-bold text-white"
              >
                {faqSaving ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingFaq)}
        title="حذف السؤال الشائع"
        message={`هل تريد حذف السؤال: "${deletingFaq?.question}"؟`}
        confirmLabel="حذف"
        onCancel={() => setDeletingFaq(null)}
        onConfirm={handleDeleteFaq}
      />
    </div>
  );
}
