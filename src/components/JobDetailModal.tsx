import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Flag,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import { Job, ReportReason, User } from '../types.ts';
import {
  buildWhatsAppUrl,
  formatFullDateAr,
  formatSalary,
  JOB_TYPE_LABELS,
  REPORT_REASON_LABELS,
} from '../lib/constants.ts';
import { apiRequest, ApiError } from '../lib/api.ts';

interface JobDetailModalProps {
  job: Job | null;
  user: User | null;
  isFavorite?: boolean;
  onToggleFavorite?: (jobId: string) => void;
  onClose: () => void;
  onOpenAuth: () => void;
  onApplied: (jobId: string) => void;
  onEditJob?: (job: Job) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const JobDetailModal: React.FC<JobDetailModalProps> = ({
  job,
  user,
  isFavorite = false,
  onToggleFavorite,
  onClose,
  onOpenAuth,
  onApplied,
  onEditJob,
  onNotify,
}) => {
  const [freshJob, setFreshJob] = useState<Job | null>(job);
  const [coverNote, setCoverNote] = useState('');
  const [sharePhone, setSharePhone] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('fake');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reportDone, setReportDone] = useState(false);

  useEffect(() => {
    setFreshJob(job);
    setCoverNote('');
    setSharePhone(true);
    setApplyError('');
    setReportOpen(false);
    setReportDone(false);
    if (!job) return;

    let cancelled = false;
    apiRequest<{ job: Job }>(`/api/jobs/${job.id}`)
      .then((res) => {
        if (!cancelled) setFreshJob(res.job);
      })
      .catch(() => {
        // fallback to passed job snapshot
      });
    return () => {
      cancelled = true;
    };
  }, [job]);

  if (!freshJob) return null;

  const isOwnerOrAdmin =
    user && (user.id === freshJob.employerId || user.role === 'admin');

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setApplyError('');
    setApplying(true);
    try {
      await apiRequest(`/api/jobs/${freshJob.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({ coverNote, sharePhone }),
      });
      onApplied(freshJob.id);
      const updated = await apiRequest<{ job: Job }>(`/api/jobs/${freshJob.id}`);
      setFreshJob(updated.job);
      onNotify('تم إرسال طلبك بنجاح! يمكنك متابعة حالته من صفحة حسابي.');
    } catch (err) {
      setApplyError(err instanceof ApiError ? err.message : 'تعذر إرسال الطلب.');
    } finally {
      setApplying(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReporting(true);
    try {
      await apiRequest(`/api/jobs/${freshJob.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      setReportDone(true);
      setReportDetails('');
      onNotify('تم استلام بلاغك وسيتولى فريق الإدارة مراجعته.');
    } catch (err) {
      onNotify(
        err instanceof ApiError ? err.message : 'تعذر إرسال البلاغ.',
        true
      );
    } finally {
      setReporting(false);
    }
  };

  const salaryText = formatSalary(
    freshJob.salaryMin,
    freshJob.salaryMax,
    freshJob.salaryCurrency,
    freshJob.salaryNote
  );
  const whatsappUrl = freshJob.contactPhone
    ? buildWhatsAppUrl(freshJob.contactPhone, freshJob.title)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F2942]/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-detail-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6">
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-4 sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500 mb-1.5">
              {freshJob.isFeatured && (
                <>
                  <span className="font-semibold text-[#15803D]">فرصة مميزة</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{freshJob.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#0F2942]">{JOB_TYPE_LABELS[freshJob.jobType]}</span>
            </div>
            <h2
              id="job-detail-title"
              className="font-display text-2xl font-bold text-[#0F2942] leading-snug"
            >
              {freshJob.title}
            </h2>
            {freshJob.employerName && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-[15px] text-slate-600 font-medium">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                {freshJob.employerName}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(freshJob.id)}
                aria-label={isFavorite ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                aria-pressed={isFavorite}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  isFavorite
                    ? 'border-[#15803D]/30 bg-[#ECFDF5] text-[#15803D]'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-[#15803D]' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Key facts strip */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 pb-5 border-b border-slate-100 text-[15px]">
          <div className="flex items-center gap-2.5 text-slate-700">
            <MapPin className="w-4 h-4 text-[#0F2942] shrink-0" />
            <span>
              {freshJob.city} — {freshJob.district}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[#15803D] font-bold tabular-nums">
            <Briefcase className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>{salaryText}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <Clock className="w-4 h-4 text-[#0F2942] shrink-0" />
            <span>{freshJob.workHours || 'تُحدد عند التواصل'}</span>
          </div>
          <div className="text-slate-700 tabular-nums">
            <span className="font-semibold text-[#0F2942]">الخبرة والشروط:</span>{' '}
            {freshJob.experienceRequired || 'غير محددة'}
          </div>
        </div>

        {/* Full tasks & requirements */}
        <div className="mt-5 space-y-2">
          <h3 className="font-display text-base font-bold text-[#0F2942]">
            الوصف الكامل للمهام والشروط
          </h3>
          <p className="text-[15px] text-slate-700 leading-8 whitespace-pre-line">
            {freshJob.description}
          </p>
          <p className="text-[13px] text-slate-500 pt-2 tabular-nums">
            تاريخ النشر: {formatFullDateAr(freshJob.createdAt)} · المشاهدات: {freshJob.viewsCount}
          </p>
        </div>

        {/* Primary contact & WhatsApp actions */}
        <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[15px]">
            {freshJob.contactPhone ? (
              <>
                <Phone className="w-5 h-5 text-[#0F2942] shrink-0" />
                <span className="font-bold text-[#0F2942]" dir="ltr">
                  {freshJob.contactPhone}
                </span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-slate-700 text-[14px]">
                  {freshJob.phoneVisibleRule === 'login_required'
                    ? 'سجّل الدخول لإظهار رقم التواصل وواتساب'
                    : 'يظهر رقم التواصل وواتساب بعد التقديم على الوظيفة حمايةً للخصوصية'}
                </span>
              </>
            )}
          </div>

          {freshJob.contactPhone && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  تواصل عبر واتساب
                </a>
              )}
              <a
                href={`tel:${freshJob.contactPhone}`}
                className="min-h-[44px] px-4 rounded-xl border border-[#0F2942]/25 bg-white hover:bg-slate-100 text-[#0F2942] text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4" />
                اتصال
              </a>
            </div>
          )}
        </div>

        {/* Owner quick action */}
        {isOwnerOrAdmin && onEditJob && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditJob(freshJob);
              }}
              className="min-h-[46px] px-5 rounded-xl bg-[#0F2942] hover:bg-[#173A5C] text-white text-[15px] font-semibold cursor-pointer"
            >
              تعديل الإعلان
            </button>
          </div>
        )}

        {/* Application area */}
        {!isOwnerOrAdmin && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            {freshJob.hasApplied ? (
              <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#15803D]/25 flex items-center gap-3 text-[#166534]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span className="text-[15px] font-semibold">
                  لقد تقدمت على هذه الوظيفة بنجاح — يمكنك متابعة الرد من قسم «حسابي».
                </span>
              </div>
            ) : !user ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-[14px] text-slate-600">
                  التقديم مجاني بالكامل. سجّل دخولك كباحث عن عمل لإرسال طلبك مباشرة.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="min-h-[48px] px-6 rounded-xl bg-[#0F2942] hover:bg-[#173A5C] text-white text-[15px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  تقديم على الوظيفة
                </button>
              </div>
            ) : user.role === 'seeker' ? (
              <form onSubmit={handleApply} className="space-y-4">
                <h3 className="font-display text-base font-bold text-[#0F2942]">
                  تقديم على الوظيفة (مجاني تماماً)
                </h3>
                {applyError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm" role="alert">
                    {applyError}
                  </div>
                )}
                <div>
                  <label htmlFor="apply-note" className="block text-[14px] font-medium text-slate-700 mb-1.5">
                    نبذة قصيرة أو خبرتك في هذه المهنة (اختياري)
                  </label>
                  <textarea
                    id="apply-note"
                    rows={3}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="مثال: لدي خبرة 3 سنوات في هذا المجال وأستطيع المباشرة فوراً."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-[15px] focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sharePhone}
                    onChange={(e) => setSharePhone(e.target.checked)}
                    className="mt-1 w-5 h-5 accent-[#15803D] shrink-0"
                  />
                  <span className="text-[14px] text-slate-700">
                    أوافق على إظهار رقم هاتفي لصاحب هذا الإعلان فقط لغرض التواصل بخصوص الوظيفة.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={applying}
                  className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-[15px] font-semibold cursor-pointer"
                >
                  {applying ? 'جاري إرسال الطلب...' : 'تقديم على الوظيفة'}
                </button>
              </form>
            ) : (
              <p className="text-[14px] text-slate-500">
                أنت تتصفح الإعلان بحساب صاحب عمل. التقديم متاح لحسابات الباحثين عن عمل فقط.
              </p>
            )}
          </div>
        )}

        {/* Report suspicious listing */}
        <div className="mt-6 pt-4 border-t border-slate-100">
          {!reportOpen ? (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-red-700 cursor-pointer"
            >
              <Flag className="w-4 h-4" />
              الإبلاغ عن إعلان مشبوه أو مكرر
            </button>
          ) : reportDone ? (
            <p className="text-[14px] text-emerald-700 font-medium">
              شكراً لتعاونك، تم تسجيل البلاغ للمراجعة من قِبل الإدارة.
            </p>
          ) : (
            <form onSubmit={handleReport} className="space-y-3 p-4 rounded-xl bg-red-50/60 border border-red-200/70">
              <div className="flex items-center justify-between">
                <h4 className="text-[14px] font-bold text-red-900">إرسال بلاغ للإدارة</h4>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ReportReason)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-[14px]"
              >
                {Object.entries(REPORT_REASON_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="وضح سبب البلاغ باختصار (اختياري)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-[14px]"
              />
              <button
                type="submit"
                disabled={reporting}
                className="min-h-[42px] px-5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer"
              >
                {reporting ? 'جاري الإرسال...' : 'تأكيد البلاغ'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
