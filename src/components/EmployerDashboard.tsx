import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { ApplicationStatus, EmployerApplicant, Job } from '../types.ts';
import {
  APPLICATION_STATUS_LABELS,
  formatFullDateAr,
  formatSalary,
  JOB_STATUS_LABELS,
  JOB_TYPE_LABELS,
} from '../lib/constants.ts';
import { apiRequest, ApiError, downloadProtectedFile } from '../lib/api.ts';

interface EmployerDashboardProps {
  onOpenPostJob: () => void;
  onEditJob: (job: Job) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  onJobsChanged?: () => void;
  refreshKey: number;
}

export const EmployerDashboard: React.FC<EmployerDashboardProps> = ({
  onOpenPostJob,
  onEditJob,
  onNotify,
  onJobsChanged,
  refreshKey,
}) => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [applicantsMap, setApplicantsMap] = useState<Record<string, EmployerApplicant[]>>({});
  const [loadingApplicants, setLoadingApplicants] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadMyJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ jobs: Job[] }>('/api/jobs/mine');
      setJobs(res.jobs);
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحميل إعلاناتك.', true);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadMyJobs();
  }, [loadMyJobs, refreshKey]);

  const toggleApplicants = async (jobId: string) => {
    if (expandedJobId === jobId) {
      setExpandedJobId(null);
      return;
    }
    setExpandedJobId(jobId);
    setLoadingApplicants(jobId);
    try {
      const res = await apiRequest<{ applicants: EmployerApplicant[] }>(
        `/api/jobs/${jobId}/applications`
      );
      setApplicantsMap((prev) => ({ ...prev, [jobId]: res.applicants }));
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحميل قائمة المتقدمين.', true);
    } finally {
      setLoadingApplicants(null);
    }
  };

  const handleToggleStatus = async (job: Job) => {
    const nextStatus = job.status === 'active' ? 'closed' : 'active';
    try {
      await apiRequest(`/api/jobs/${job.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: nextStatus } : j)));
      onJobsChanged?.();
      onNotify(
        nextStatus === 'closed'
          ? 'تم إغلاق الإعلان وإخفاؤه من البحث.'
          : 'تمت إعادة فتح الإعلان للبحث.'
      );
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الإعلان.', true);
    }
  };

  const handleDelete = async (jobId: string) => {
    try {
      await apiRequest(`/api/jobs/${jobId}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      setConfirmDeleteId(null);
      if (expandedJobId === jobId) setExpandedJobId(null);
      onJobsChanged?.();
      onNotify('تم حذف الإعلان نهائياً.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر حذف الإعلان.', true);
    }
  };

  const handleApplicantStatus = async (
    jobId: string,
    appId: string,
    status: ApplicationStatus
  ) => {
    try {
      await apiRequest(`/api/applications/${appId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setApplicantsMap((prev) => ({
        ...prev,
        [jobId]: (prev[jobId] || []).map((a) => (a.id === appId ? { ...a, status } : a)),
      }));
      onNotify('تم تحديث حالة المتقدم.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحديث الحالة.', true);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            إدارة إعلانات العمل والمتقدمين
          </h1>
          <p className="mt-1 text-[15px] text-slate-600">
            أنشئ فرص العمل، عدّلها، أو أغلقها بعد إيجاد العامل المناسب.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPostJob}
          className="min-h-[48px] px-5 rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          نشر فرصة عمل
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            لا توجد لديك إعلانات بعد
          </h2>
          <p className="text-[15px] text-slate-600 max-w-md mx-auto">
            انشر أول فرصة عمل الآن ليتمكن العمال والسائقون والحرفيون في حلب وسوريا من التقديم عليها مباشرة.
          </p>
          <button
            type="button"
            onClick={onOpenPostJob}
            className="min-h-[48px] px-6 rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] text-white text-[15px] font-semibold cursor-pointer"
          >
            نشر أول إعلان
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const isExpanded = expandedJobId === job.id;
            const applicants = applicantsMap[job.id] || [];
            return (
              <div
                key={job.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <div className="p-5 sm:p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
                        <span
                          className={`font-semibold ${
                            job.status === 'active'
                              ? 'text-emerald-700'
                              : job.status === 'closed'
                                ? 'text-slate-600'
                                : 'text-red-700'
                          }`}
                        >
                          {JOB_STATUS_LABELS[job.status]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{JOB_TYPE_LABELS[job.jobType]}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {job.city} — {job.district}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatFullDateAr(job.createdAt)}</span>
                      </div>
                      <h3 className="font-display text-xl font-bold text-[#0F172A]">
                        {job.title}
                      </h3>
                      <p className="text-[14px] text-slate-600 tabular-nums">
                        {formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryNote)}
                        {' · '}
                        المشاهدات: {job.viewsCount}
                        {' · '}
                        المتقدمون: {job.applicantsCount}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleApplicants(job.id)}
                        className="min-h-[42px] px-4 rounded-xl bg-[#EAF4F2] hover:bg-[#dcebe8] text-[#0E6251] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Users className="w-4 h-4" />
                        المتقدمون ({job.applicantsCount})
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditJob(job)}
                        className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                        تعديل
                      </button>
                      {(job.status === 'active' || job.status === 'closed') && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(job)}
                          className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
                        >
                          {job.status === 'active' ? 'إغلاق الإعلان' : 'إعادة فتح'}
                        </button>
                      )}
                      {confirmDeleteId === job.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(job.id)}
                            className="min-h-[42px] px-3 rounded-xl bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-xs cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(job.id)}
                          className="min-h-[42px] px-3 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
                          aria-label="حذف الإعلان"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50 p-5 sm:p-6">
                    {loadingApplicants === job.id ? (
                      <p className="text-sm text-slate-500">جاري تحميل قائمة المتقدمين...</p>
                    ) : applicants.length === 0 ? (
                      <p className="text-[15px] text-slate-600">
                        لم يتقدم أحد على هذه الوظيفة بعد.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {applicants.map((ap) => (
                          <div
                            key={ap.id}
                            className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-slate-500">
                                <span className="font-semibold text-slate-800">{ap.fullName}</span>
                                {ap.profession && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{ap.profession}</span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">خبرة {ap.experienceYears} سنة</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {ap.city} {ap.district ? `— ${ap.district}` : ''}
                                </span>
                              </div>
                              {ap.coverNote && (
                                <p className="text-[14px] text-slate-700 leading-relaxed">
                                  {ap.coverNote}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                {ap.phoneShared && ap.phone ? (
                                  <a
                                    href={`tel:${ap.phone}`}
                                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0E6251] hover:underline"
                                  >
                                    <Phone className="w-4 h-4" />
                                    <span dir="ltr">{ap.phone}</span>
                                  </a>
                                ) : (
                                  <span className="text-xs text-slate-500">
                                    لم يوافق الباحث على إظهار الرقم
                                  </span>
                                )}
                                {ap.cvUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      downloadProtectedFile(ap.cvUrl, ap.cvFilename || 'cv.pdf').catch(
                                        (e) => onNotify(e.message, true)
                                      )
                                    }
                                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-[#0E6251] cursor-pointer"
                                  >
                                    <Download className="w-4 h-4" />
                                    تحميل السيرة الذاتية
                                  </button>
                                )}
                              </div>
                            </div>

                            <select
                              value={ap.status}
                              onChange={(e) =>
                                handleApplicantStatus(
                                  job.id,
                                  ap.id,
                                  e.target.value as ApplicationStatus
                                )
                              }
                              className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-medium shrink-0"
                            >
                              {Object.entries(APPLICATION_STATUS_LABELS).map(([k, v]) => (
                                <option key={k} value={k}>
                                  {v}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
