import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  AdBanner,
  AdminStats,
  Category,
  Job,
  ReportItem,
  User,
} from '../types.ts';
import {
  formatFullDateAr,
  JOB_STATUS_LABELS,
  REPORT_REASON_LABELS,
  ROLE_LABELS,
  SYRIAN_CITIES,
} from '../lib/constants.ts';
import { apiRequest, ApiError } from '../lib/api.ts';

interface AdminDashboardProps {
  onNotify: (msg: string, isError?: boolean) => void;
  onCategoriesChanged: () => void;
  onDataChanged?: () => void;
}

type AdminTab = 'jobs' | 'reports' | 'users' | 'categories' | 'ads';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNotify,
  onCategoriesChanged,
  onDataChanged,
}) => {
  const [tab, setTab] = useState<AdminTab>('jobs');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [ads, setAds] = useState<AdBanner[]>([]);
  const [loading, setLoading] = useState(true);

  // Add category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Add commercial ad banner form
  const [adSponsor, setAdSponsor] = useState('');
  const [adTitle, setAdTitle] = useState('');
  const [adDesc, setAdDesc] = useState('');
  const [adCity, setAdCity] = useState('حلب');
  const [adLink, setAdLink] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, jb, rp, us, ct, ad] = await Promise.all([
        apiRequest<{ stats: AdminStats }>('/api/admin/overview'),
        apiRequest<{ jobs: Job[] }>('/api/admin/jobs'),
        apiRequest<{ reports: ReportItem[] }>('/api/admin/reports'),
        apiRequest<{ users: User[] }>('/api/admin/users'),
        apiRequest<{ categories: Category[] }>('/api/admin/categories'),
        apiRequest<{ ads: AdBanner[] }>('/api/ads'),
      ]);
      setStats(ov.stats);
      setJobs(jb.jobs);
      setReports(rp.reports);
      setUsers(us.users);
      setCategories(ct.categories);
      setAds(ad.ads);
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحميل لوحة الإدارة.', true);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleJobStatus = async (jobId: string, status: Job['status']) => {
    try {
      await apiRequest(`/api/jobs/${jobId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status } : j)));
      onDataChanged?.();
      void loadAll();
      onNotify('تم تحديث حالة الإعلان.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحديث الإعلان.', true);
    }
  };

  const handleToggleFeatured = async (job: Job) => {
    try {
      await apiRequest(`/api/admin/jobs/${job.id}/featured`, {
        method: 'PATCH',
        body: JSON.stringify({ isFeatured: !job.isFeatured }),
      });
      setJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, isFeatured: !job.isFeatured } : j))
      );
      onDataChanged?.();
      onNotify(!job.isFeatured ? 'تم تمييز الإعلان في أعلى النتائج.' : 'تم إلغاء تمييز الإعلان.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر التحديث.', true);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    try {
      await apiRequest(`/api/jobs/${jobId}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      onDataChanged?.();
      onNotify('تم حذف الإعلان المخالف.');
      void loadAll();
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر الحذف.', true);
    }
  };

  const handleReportStatus = async (reportId: string, status: 'resolved' | 'dismissed') => {
    try {
      await apiRequest(`/api/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
      void loadAll();
      onNotify('تمت معالجة البلاغ.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر معالجة البلاغ.', true);
    }
  };

  const handleToggleSuspendUser = async (target: User) => {
    try {
      const res = await apiRequest<{ user: User }>(`/api/admin/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isSuspended: !target.isSuspended }),
      });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.user : u)));
      onNotify(res.user.isSuspended ? 'تم إيقاف الحساب.' : 'تمت إعادة تفعيل الحساب.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحديث الحساب.', true);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ category: Category }>('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ nameAr: newCatName, descriptionAr: newCatDesc }),
      });
      setCategories((prev) => [...prev, res.category]);
      setNewCatName('');
      setNewCatDesc('');
      onCategoriesChanged();
      onNotify('تمت إضافة القسم بنجاح.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر إضافة القسم.', true);
    }
  };

  const handleToggleCategory = async (cat: Category) => {
    try {
      await apiRequest(`/api/admin/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, isActive: !cat.isActive } : c))
      );
      onCategoriesChanged();
      onNotify('تم تحديث حالة القسم.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر تحديث القسم.', true);
    }
  };

  const handleAddAd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ ad: AdBanner }>('/api/admin/ads', {
        method: 'POST',
        body: JSON.stringify({
          sponsorName: adSponsor,
          titleAr: adTitle,
          descriptionAr: adDesc,
          targetCity: adCity,
          linkUrl: adLink.trim() || undefined,
        }),
      });
      setAds((prev) => [res.ad, ...prev]);
      setAdSponsor('');
      setAdTitle('');
      setAdDesc('');
      setAdLink('');
      onDataChanged?.();
      onNotify('تم نشر الإعلان التجاري بنجاح.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر نشر الإعلان.', true);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    try {
      await apiRequest(`/api/admin/ads/${adId}`, { method: 'DELETE' });
      setAds((prev) => prev.filter((a) => a.id !== adId));
      onDataChanged?.();
      onNotify('تم حذف الإعلان التجاري.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر حذف الإعلان.', true);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'jobs', label: `الإعلانات (${jobs.length})` },
    { id: 'reports', label: `البلاغات (${stats?.openReports ?? 0})` },
    { id: 'users', label: `المستخدمون (${users.length})` },
    { id: 'categories', label: 'الأقسام' },
    { id: 'ads', label: 'الإعلانات التجارية' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          لوحة إدارة منصة شغلني
        </h1>
        <p className="mt-1 text-[15px] text-slate-600">
          إدارة المستخدمين، مراجعة الإعلانات، معالجة البلاغات، وضبط أقسام التطبيق والإعلانات التجارية.
        </p>
      </div>

      {/* Real DB stats row */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'إجمالي المستخدمين', value: stats.usersCount },
            { label: 'الوظائف المتاحة', value: stats.jobsActive },
            { label: 'طلبات التقديم', value: stats.applicationsCount },
            { label: 'بلاغات مفتوحة', value: stats.openReports },
          ].map((k) => (
            <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-[13px] text-slate-500">{k.label}</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
                {k.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Segmented tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[42px] px-4 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-slate-500">
          جاري تحميل بيانات الإدارة...
        </div>
      ) : (
        <>
          {tab === 'jobs' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              {jobs.length === 0 ? (
                <div className="p-8 text-center text-slate-600">
                  لا توجد إعلانات وظائف في قاعدة البيانات حتى الآن.
                </div>
              ) : (
                <table className="w-full text-right text-[14px] min-w-[700px]">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-4 font-semibold">العنوان</th>
                      <th className="p-4 font-semibold">المكان</th>
                      <th className="p-4 font-semibold">الحالة</th>
                      <th className="p-4 font-semibold">التاريخ</th>
                      <th className="p-4 font-semibold">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jobs.map((job) => (
                      <tr key={job.id} className="hover:bg-slate-50/60">
                        <td className="p-4">
                          <div className="font-semibold text-[#0F172A]">{job.title}</div>
                          <div className="text-xs text-slate-500">
                            {job.employerName} {job.isFeatured ? '· إعلان مميز' : ''}
                          </div>
                        </td>
                        <td className="p-4 text-slate-700">
                          {job.city} — {job.district}
                        </td>
                        <td className="p-4">{JOB_STATUS_LABELS[job.status]}</td>
                        <td className="p-4 text-slate-500 tabular-nums">
                          {formatFullDateAr(job.createdAt)}
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleFeatured(job)}
                              className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-800 text-xs font-semibold cursor-pointer"
                            >
                              {job.isFeatured ? 'إلغاء التمييز' : 'تمييز'}
                            </button>
                            {job.status !== 'active' && (
                              <button
                                type="button"
                                onClick={() => handleJobStatus(job.id, 'active')}
                                className="px-2.5 py-1.5 rounded-lg border border-emerald-300 text-emerald-800 text-xs font-semibold cursor-pointer"
                              >
                                تفعيل
                              </button>
                            )}
                            {job.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => handleJobStatus(job.id, 'rejected')}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                              >
                                إخفاء
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteJob(job.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                            >
                              حذف
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600">
                  لا توجد بلاغات مسجلة حالياً.
                </div>
              ) : (
                reports.map((rp) => (
                  <div
                    key={rp.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-[13px] text-slate-500">
                        {REPORT_REASON_LABELS[rp.reason]} · المبلّغ: {rp.reporterName} ·{' '}
                        {rp.status === 'open'
                          ? 'مفتوح'
                          : rp.status === 'resolved'
                            ? 'تمت المعالجة'
                            : 'مغلق'}
                      </div>
                      <h3 className="font-bold text-[#0F172A]">
                        الإعلان: {rp.jobTitle} ({rp.jobCity})
                      </h3>
                      {rp.details && <p className="text-[14px] text-slate-600">{rp.details}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {rp.status === 'open' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReportStatus(rp.id, 'resolved')}
                            className="min-h-[40px] px-4 rounded-xl bg-[#0E6251] text-white text-xs font-semibold cursor-pointer"
                          >
                            تمت المعالجة
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReportStatus(rp.id, 'dismissed')}
                            className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            تجاهل البلاغ
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteJob(rp.jobId)}
                        className="min-h-[40px] px-4 rounded-xl bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        حذف الإعلان
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'users' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-right text-[14px] min-w-[650px]">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-4 font-semibold">الاسم</th>
                    <th className="p-4 font-semibold">الدور</th>
                    <th className="p-4 font-semibold">الهاتف</th>
                    <th className="p-4 font-semibold">المدينة</th>
                    <th className="p-4 font-semibold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="p-4 font-semibold text-[#0F172A]">
                        {u.fullName}
                        {u.companyName && (
                          <div className="text-xs font-normal text-slate-500">{u.companyName}</div>
                        )}
                      </td>
                      <td className="p-4 text-slate-700">{ROLE_LABELS[u.role]}</td>
                      <td className="p-4 text-slate-700 tabular-nums" dir="ltr">
                        {u.phone}
                      </td>
                      <td className="p-4 text-slate-600">{u.city}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <span className={u.isSuspended ? 'text-red-700 font-semibold' : 'text-emerald-700'}>
                            {u.isSuspended ? 'موقوف' : 'نشط'}
                          </span>
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleSuspendUser(u)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                            >
                              {u.isSuspended ? 'إعادة تفعيل' : 'إيقاف'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'categories' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddCategory}
                className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="اسم القسم الجديد"
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-[14px]"
                />
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="وصف مختصر"
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-[14px]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[#0E6251] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  إضافة قسم
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-[#0F172A]">{cat.nameAr}</div>
                      <div className="text-[13px] text-slate-500">{cat.descriptionAr}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCategory(cat)}
                      className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold border cursor-pointer ${
                        cat.isActive
                          ? 'border-emerald-300 text-emerald-800 bg-emerald-50/50'
                          : 'border-slate-300 text-slate-600 bg-slate-50'
                      }`}
                    >
                      {cat.isActive ? 'مفعّل' : 'مخفي'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'ads' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddAd}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  إضافة مساحة إعلان تجاري جديدة
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={adSponsor}
                    onChange={(e) => setAdSponsor(e.target.value)}
                    placeholder="اسم الشركة أو المعلن"
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-[14px]"
                  />
                  <input
                    type="text"
                    required
                    value={adTitle}
                    onChange={(e) => setAdTitle(e.target.value)}
                    placeholder="عنوان الإعلان"
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-[14px]"
                  />
                </div>
                <input
                  type="text"
                  value={adDesc}
                  onChange={(e) => setAdDesc(e.target.value)}
                  placeholder="وصف قصير للإعلان"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-[14px]"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={adCity}
                    onChange={(e) => setAdCity(e.target.value)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-[14px]"
                  >
                    <option value="الكل">كل المحافظات</option>
                    {SYRIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    dir="ltr"
                    value={adLink}
                    onChange={(e) => setAdLink(e.target.value)}
                    placeholder="https://... (اختياري)"
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-[14px] text-right"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 rounded-xl bg-[#0E6251] text-white text-sm font-semibold cursor-pointer"
                  >
                    نشر الإعلان التجاري
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {ads.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600">
                    لا توجد إعلانات تجارية منشورة حالياً.
                  </div>
                ) : (
                  ads.map((ad) => (
                    <div
                      key={ad.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-xs text-slate-500">
                          معلن: {ad.sponsorName} · {ad.targetCity}
                        </div>
                        <div className="font-bold text-[#0F172A]">{ad.titleAr}</div>
                        <div className="text-sm text-slate-600">{ad.descriptionAr}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAd(ad.id)}
                        className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-700 cursor-pointer"
                        aria-label="حذف الإعلان التجاري"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
