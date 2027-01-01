import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Category, Job, JobType } from '../types.ts';
import {
  ALEPPO_DISTRICTS,
  combineWhatsAppPhone,
  splitPhoneCountryCode,
  SYRIAN_CITIES,
  WHATSAPP_COUNTRY_CODES,
} from '../lib/constants.ts';
import { apiRequest, ApiError } from '../lib/api.ts';

interface JobFormModalProps {
  open: boolean;
  categories: Category[];
  defaultPhone?: string;
  defaultCity?: string;
  editingJob?: Job | null;
  onClose: () => void;
  onSaved: (job: Job) => void;
}

export const JobFormModal: React.FC<JobFormModalProps> = ({
  open,
  categories,
  defaultPhone = '',
  defaultCity = 'حلب',
  editingJob,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(defaultCity);
  const [district, setDistrict] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [salaryCurrency, setSalaryCurrency] = useState<'SYP' | 'USD'>('SYP');
  const [salaryNote, setSalaryNote] = useState('');
  const [workHours, setWorkHours] = useState('');
  const [jobType, setJobType] = useState<JobType>('permanent');
  const [experienceRequired, setExperienceRequired] = useState('');
  const [countryCode, setCountryCode] = useState('+963');
  const [localPhone, setLocalPhone] = useState('');
  const [showPhonePublic, setShowPhonePublic] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingJob) {
      const parsed = splitPhoneCountryCode(editingJob.contactPhone || defaultPhone);
      setTitle(editingJob.title);
      setCategoryId(editingJob.categoryId);
      setDescription(editingJob.description);
      setCity(editingJob.city);
      setDistrict(editingJob.district);
      setSalaryMin(editingJob.salaryMin !== null ? String(editingJob.salaryMin) : '');
      setSalaryMax(editingJob.salaryMax !== null ? String(editingJob.salaryMax) : '');
      setSalaryCurrency(editingJob.salaryCurrency);
      setSalaryNote(editingJob.salaryNote);
      setWorkHours(editingJob.workHours);
      setJobType(editingJob.jobType);
      setExperienceRequired(editingJob.experienceRequired);
      setCountryCode(parsed.countryCode);
      setLocalPhone(parsed.localNumber);
      setShowPhonePublic(editingJob.showPhonePublic);
    } else {
      const parsed = splitPhoneCountryCode(defaultPhone);
      setTitle('');
      setCategoryId(categories[0]?.id || 'drivers');
      setDescription('');
      setCity(defaultCity || 'حلب');
      setDistrict('');
      setSalaryMin('');
      setSalaryMax('');
      setSalaryCurrency('SYP');
      setSalaryNote('');
      setWorkHours('من 8 صباحاً حتى 5 مساءً');
      setJobType('permanent');
      setExperienceRequired('غير مطلوبة / خبرة عملية');
      setCountryCode(parsed.countryCode);
      setLocalPhone(parsed.localNumber);
      setShowPhonePublic(true);
    }
  }, [open, editingJob, categories, defaultPhone, defaultCity]);

  if (!open) return null;

  const activeCountry =
    WHATSAPP_COUNTRY_CODES.find((c) => c.code === countryCode) || WHATSAPP_COUNTRY_CODES[0];
  const fullWhatsAppPhone = combineWhatsAppPhone(countryCode, localPhone);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const combinedDigits = fullWhatsAppPhone.replace(/\D/g, '');
    if (!fullWhatsAppPhone || combinedDigits.length < 7 || combinedDigits.length > 15) {
      setError('يرجى إدخال رقم واتساب صحيح مع رمز الدولة (مثال: 944123456 مع +963 أو 5321234567 مع +90).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title,
        categoryId,
        description,
        city,
        district,
        salaryMin: salaryMin.trim() === '' ? null : Number(salaryMin),
        salaryMax: salaryMax.trim() === '' ? null : Number(salaryMax),
        salaryCurrency,
        salaryNote,
        workHours,
        jobType,
        experienceRequired,
        contactPhone: fullWhatsAppPhone,
        showPhonePublic,
      };
      const res = editingJob
        ? await apiRequest<{ job: Job }>(`/api/jobs/${editingJob.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest<{ job: Job }>('/api/jobs', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      onSaved(res.job);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ إعلان الوظيفة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-form-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <h2 id="job-form-title" className="font-display text-xl font-bold text-[#0F172A]">
            {editingJob ? 'تعديل إعلان الوظيفة' : 'نشر فرصة عمل جديدة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-[14px]" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="jf-title" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
              عنوان الوظيفة *
            </label>
            <input
              id="jf-title"
              type="text"
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: مطلوب سائق فان توزيع في حلب، أو عامل معمل نسيج"
              className="w-full min-h-[46px] px-4 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="jf-cat" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                فئة المهنة *
              </label>
              <select
                id="jf-cat"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0E6251] focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="jf-type" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                نوع العمل *
              </label>
              <select
                id="jf-type"
                value={jobType}
                onChange={(e) => setJobType(e.target.value as JobType)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0E6251] focus:outline-none"
              >
                <option value="permanent">دوام كامل</option>
                <option value="temporary">دوام جزئي</option>
                <option value="daily">يومي</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="jf-desc" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
              وصف العمل والمهام المطلوبة *
            </label>
            <textarea
              id="jf-desc"
              required
              minLength={15}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اشرح تفاصيل العمل بوضوح، المواصلات أو المزايا إن وجدت، وما هو المطلوب من العامل..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-[15px] leading-relaxed focus:border-[#0E6251] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="jf-city" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                المحافظة / المدينة *
              </label>
              <select
                id="jf-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0E6251] focus:outline-none"
              >
                {SYRIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="jf-district" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                المنطقة أو الحي *
              </label>
              <input
                id="jf-district"
                type="text"
                required
                list="aleppo-districts-job"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="مثال: الشيخ نجار، الحمدانية، الجميلية"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
              />
              {city === 'حلب' && (
                <datalist id="aleppo-districts-job">
                  {ALEPPO_DISTRICTS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="jf-smin" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                الراتب من (اختياري)
              </label>
              <input
                id="jf-smin"
                type="number"
                min="0"
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
                placeholder="مثال: 1500000"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] tabular-nums focus:border-[#0E6251] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="jf-smax" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                إلى (اختياري)
              </label>
              <input
                id="jf-smax"
                type="number"
                min="0"
                value={salaryMax}
                onChange={(e) => setSalaryMax(e.target.value)}
                placeholder="مثال: 2000000"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] tabular-nums focus:border-[#0E6251] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="jf-curr" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                العملة
              </label>
              <select
                id="jf-curr"
                value={salaryCurrency}
                onChange={(e) => setSalaryCurrency(e.target.value as 'SYP' | 'USD')}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0E6251] focus:outline-none"
              >
                <option value="SYP">ليرة سورية (ل.س)</option>
                <option value="USD">دولار أمريكي</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="jf-hours" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                ساعات العمل
              </label>
              <input
                id="jf-hours"
                type="text"
                value={workHours}
                onChange={(e) => setWorkHours(e.target.value)}
                placeholder="مثال: 8 ساعات يومياً"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="jf-exp" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                الخبرة المطلوبة
              </label>
              <input
                id="jf-exp"
                type="text"
                value={experienceRequired}
                onChange={(e) => setExperienceRequired(e.target.value)}
                placeholder="مثال: سنة واحدة على الأقل"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="jf-phone" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                رقم الواتساب للتواصل المباشر *
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  id="jf-country-code"
                  aria-label="رمز الدولة"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  dir="ltr"
                  className="sm:w-44 min-h-[46px] px-3 rounded-xl border border-slate-300 bg-white text-[14px] font-semibold text-[#0F2942] focus:border-[#15803D] focus:outline-none"
                >
                  {WHATSAPP_COUNTRY_CODES.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.code} ({opt.labelAr})
                    </option>
                  ))}
                </select>
                <input
                  id="jf-phone"
                  type="tel"
                  required
                  inputMode="tel"
                  dir="ltr"
                  value={localPhone}
                  onChange={(e) => setLocalPhone(e.target.value)}
                  placeholder={activeCountry.placeholder}
                  className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] text-right focus:border-[#15803D] focus:outline-none"
                />
              </div>
              {fullWhatsAppPhone && (
                <p className="mt-1.5 text-[12px] text-slate-500">
                  الرقم الدولي الذي سيُفتح في واتساب:{' '}
                  <span className="font-semibold text-[#15803D]" dir="ltr">
                    {fullWhatsAppPhone}
                  </span>
                </p>
              )}
            </div>
            <div>
              <label htmlFor="jf-snote" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                ملاحظة عن الراتب (اختياري)
              </label>
              <input
                id="jf-snote"
                type="text"
                value={salaryNote}
                onChange={(e) => setSalaryNote(e.target.value)}
                placeholder="مثال: أسبوعي أو مع نسبة مبيعات"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#ECFDF5]/60 border border-[#15803D]/20 cursor-pointer">
            <input
              type="checkbox"
              checked={showPhonePublic}
              onChange={(e) => setShowPhonePublic(e.target.checked)}
              className="mt-1 w-5 h-5 accent-[#15803D] shrink-0"
            />
            <span className="text-[14px] text-slate-700 leading-relaxed">
              إظهار زر «تواصل عبر واتساب» ورقم الهاتف داخل الإعلان للتواصل المباشر مع الباحثين عن عمل. (يمكنك إلغاء التحديد لإخفاء الرقم حتى يتقدم الباحث رسمياً).
            </span>
          </label>

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-5 rounded-xl border border-slate-300 text-slate-700 text-[15px] font-semibold hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] px-6 rounded-xl bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-[15px] font-semibold cursor-pointer"
            >
              {submitting
                ? 'جاري الحفظ...'
                : editingJob
                  ? 'حفظ التعديلات'
                  : 'نشر الإعلان الآن'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
