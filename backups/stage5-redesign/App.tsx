import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import {
  AdBanner,
  AppView,
  Category,
  Job,
  MonetizationPlan,
} from './types.ts';
import {
  ALEPPO_DISTRICTS,
  HERO_IMAGE_URL,
  LOGISTICS_IMAGE_URL,
  SYRIAN_CITIES,
  TRADES_IMAGE_URL,
} from './lib/constants.ts';
import { apiRequest, ApiError } from './lib/api.ts';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { JobCard } from './components/JobCard.tsx';
import { CategoryIcon } from './components/CategoryIcon.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { JobFormModal } from './components/JobFormModal.tsx';
import { JobDetailModal } from './components/JobDetailModal.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { EmployerDashboard } from './components/EmployerDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { PlansSection } from './components/PlansSection.tsx';

function ShaghilniApp() {
  const { user, hasAdmin } = useAuth();
  const [view, setView] = useState<AppView>('home');

  const [categories, setCategories] = useState<Category[]>([]);
  const [plans, setPlans] = useState<MonetizationPlan[]>([]);
  const [ads, setAds] = useState<AdBanner[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState('');

  // Search & advanced filters
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('حلب');
  const [districtFilter, setDistrictFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [jobTypeFilter, setJobTypeFilter] = useState('all');
  const [minSalaryFilter, setMinSalaryFilter] = useState('');
  const [postedWithinFilter, setPostedWithinFilter] = useState('all');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modals & UI state
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'admin-setup'>('login');
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [employerRefreshKey, setEmployerRefreshKey] = useState(0);

  // Toast notification
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4000);
  }, []);

  const loadTaxonomy = useCallback(async () => {
    try {
      const [catRes, planRes] = await Promise.all([
        apiRequest<{ categories: Category[] }>('/api/categories'),
        apiRequest<{ plans: MonetizationPlan[] }>('/api/plans'),
      ]);
      setCategories(catRes.categories);
      setPlans(planRes.plans);
    } catch (err) {
      notify(
        err instanceof ApiError ? err.message : 'تعذر تحميل أقسام المهن. يرجى إعادة المحاولة.',
        true
      );
    }
  }, [notify]);

  const loadAds = useCallback(async (city: string) => {
    try {
      const qs = city && city !== 'الكل' ? `?city=${encodeURIComponent(city)}` : '';
      const res = await apiRequest<{ ads: AdBanner[] }>(`/api/ads${qs}`);
      setAds(res.ads);
    } catch {
      // ignore
    }
  }, []);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    setJobsError('');
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (cityFilter) params.set('city', cityFilter);
      if (districtFilter.trim()) params.set('district', districtFilter.trim());
      if (categoryFilter !== 'all') params.set('categoryId', categoryFilter);
      if (jobTypeFilter !== 'all') params.set('jobType', jobTypeFilter);
      if (minSalaryFilter.trim()) params.set('minSalary', minSalaryFilter.trim());
      if (postedWithinFilter !== 'all') params.set('postedWithin', postedWithinFilter);

      const res = await apiRequest<{ jobs: Job[] }>(`/api/jobs?${params.toString()}`);
      setJobs(res.jobs);
    } catch (err) {
      setJobsError(err instanceof ApiError ? err.message : 'تعذر تحميل فرص العمل.');
    } finally {
      setLoadingJobs(false);
    }
  }, [
    searchQuery,
    cityFilter,
    districtFilter,
    categoryFilter,
    jobTypeFilter,
    minSalaryFilter,
    postedWithinFilter,
  ]);

  useEffect(() => {
    void loadTaxonomy();
  }, [loadTaxonomy]);

  useEffect(() => {
    void loadAds(cityFilter);
  }, [cityFilter, loadAds]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const openAuth = (tab: 'login' | 'register' | 'admin-setup' = 'login') => {
    setAuthTab(tab);
    setAuthOpen(true);
  };

  const openPostJob = () => {
    if (!user) {
      openAuth('register');
      return;
    }
    if (user.role === 'seeker') {
      notify('نشر الإعلانات متاح لحسابات أصحاب العمل والشركات.', true);
      return;
    }
    setEditingJob(null);
    setJobFormOpen(true);
  };

  const handleEditJob = (job: Job) => {
    setEditingJob(job);
    setJobFormOpen(true);
  };

  const handleJobSaved = () => {
    void loadJobs();
    void loadTaxonomy();
    setEmployerRefreshKey((k) => k + 1);
    notify(editingJob ? 'تم حفظ تعديلات الإعلان بنجاح.' : 'تم نشر فرصة العمل بنجاح وهي ظاهرة الآن في البحث.');
  };

  const handleNavigate = (next: AppView) => {
    if (next === 'profile' && !user) {
      openAuth('login');
      return;
    }
    if (next === 'employer' && user?.role !== 'employer' && user?.role !== 'admin') {
      openAuth('register');
      return;
    }
    if (next === 'admin' && user?.role !== 'admin') {
      openAuth(hasAdmin ? 'login' : 'admin-setup');
      return;
    }
    setView(next);
    if (next === 'home') {
      void loadJobs();
      void loadAds(cityFilter);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setCityFilter('الكل');
    setDistrictFilter('');
    setCategoryFilter('all');
    setJobTypeFilter('all');
    setMinSalaryFilter('');
    setPostedWithinFilter('all');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(districtFilter.trim()) ||
    categoryFilter !== 'all' ||
    jobTypeFilter !== 'all' ||
    Boolean(minSalaryFilter.trim()) ||
    postedWithinFilter !== 'all';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F8]">
      <Navbar
        view={view}
        onNavigate={handleNavigate}
        user={user}
        onOpenAuth={openAuth}
        onOpenPostJob={openPostJob}
      />

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed top-18 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] px-4 py-3.5 rounded-xl border text-[14px] font-semibold flex items-center justify-between gap-3 shadow-md ${
            toast.isError
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-[#0E6251] border-[#0E6251] text-white'
          }`}
          role="status"
        >
          <span>{toast.msg}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="shrink-0 opacity-80 hover:opacity-100 cursor-pointer"
            aria-label="إخفاء التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1">
        {view === 'home' && (
          <>
            {/* Hero Section — Balanced 2-column split on desktop */}
            <section className="bg-white border-b border-slate-200">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                    <p className="text-[14px] font-semibold text-[#0E6251]">
                      منصة العمل والمهن والحرف — نبدأ من حلب نحو كل سوريا
                    </p>
                    <h1
                      className="font-display font-bold text-[#0F172A] leading-[1.22]"
                      style={{ fontSize: 'clamp(2rem, 3.6vw, 3.1rem)', textWrap: 'balance' }}
                    >
                      شغلني يجمع الباحثين عن عمل وأصحاب الورش والمعامل بكل سهولة
                    </h1>
                    <p className="text-[16px] text-slate-600 leading-relaxed max-w-xl">
                      ابحث عن فرص عمل حقيقية للسائقين، عمال المعامل، البناء، الكهرباء والسباكة، المطاعم والمستودعات. مجانية بالكامل للباحثين عن عمل وبواجهة بسيطة مناسبة للجميع.
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          document
                            .getElementById('jobs-search-section')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="min-h-[48px] px-6 rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] text-white text-[15px] font-semibold transition-colors cursor-pointer"
                      >
                        تصفح فرص العمل
                      </button>
                      <button
                        type="button"
                        onClick={openPostJob}
                        className="min-h-[48px] px-6 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] text-[15px] font-semibold transition-colors cursor-pointer"
                      >
                        نشر إعلان وظيفة
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="relative h-64 sm:h-80 lg:h-full min-h-[260px] rounded-2xl overflow-hidden bg-slate-200">
                      <img
                        src={HERO_IMAGE_URL}
                        alt="حرفيون وعمال في ورشة مضاءة بطراز معماري حلبي"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* First-run admin claim notice (only shown when zero admins exist in DB) */}
            {!hasAdmin && !user && (
              <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-6">
                <div className="p-4 rounded-2xl bg-[#EAF4F2] border border-[#0E6251]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-[14px] text-[#0E6251]">
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                    <span>
                      تشغيل أول للمنصة: يمكنك الآن إعداد حساب المدير الأساسي لحماية المنصة ومراجعة الإعلانات.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAuth('admin-setup')}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0E6251] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    إعداد حساب المدير
                  </button>
                </div>
              </div>
            )}

            {/* Search & Filters Section */}
            <section
              id="jobs-search-section"
              className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-4 space-y-5"
            >
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-5 relative">
                    <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث باسم المهنة (سائق، كهربائي، عامل معمل...)"
                      aria-label="البحث عن وظيفة"
                      className="w-full min-h-[48px] pr-11 pl-4 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0E6251] focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <select
                      value={cityFilter}
                      onChange={(e) => {
                        setCityFilter(e.target.value);
                        setDistrictFilter('');
                      }}
                      aria-label="اختيار المحافظة"
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0E6251] focus:outline-none"
                    >
                      <option value="الكل">كل المحافظات السورية</option>
                      {SYRIAN_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <select
                      value={jobTypeFilter}
                      onChange={(e) => setJobTypeFilter(e.target.value)}
                      aria-label="نوع الدوام"
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0E6251] focus:outline-none"
                    >
                      <option value="all">كل أنواع الدوام</option>
                      <option value="permanent">دائم</option>
                      <option value="temporary">مؤقت</option>
                      <option value="daily">يومي</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedFilters((s) => !s)}
                      className={`w-full min-h-[48px] px-3 rounded-xl border text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        showAdvancedFilters
                          ? 'border-[#0E6251] bg-[#EAF4F2] text-[#0E6251]'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                      تصفية أدق
                    </button>
                  </div>
                </div>

                {showAdvancedFilters && (
                  <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="flt-cat" className="block text-xs font-semibold text-slate-600 mb-1">
                        فئة المهنة
                      </label>
                      <select
                        id="flt-cat"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-[14px]"
                      >
                        <option value="all">كل الفئات</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.nameAr}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="flt-dist" className="block text-xs font-semibold text-slate-600 mb-1">
                        المنطقة / الحي
                      </label>
                      <input
                        id="flt-dist"
                        type="text"
                        list="aleppo-districts-search"
                        value={districtFilter}
                        onChange={(e) => setDistrictFilter(e.target.value)}
                        placeholder="مثال: الحمدانية، الشيخ نجار"
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-[14px]"
                      />
                      {cityFilter === 'حلب' && (
                        <datalist id="aleppo-districts-search">
                          {ALEPPO_DISTRICTS.map((d) => (
                            <option key={d} value={d} />
                          ))}
                        </datalist>
                      )}
                    </div>
                    <div>
                      <label htmlFor="flt-sal" className="block text-xs font-semibold text-slate-600 mb-1">
                        الحد الأدنى للراتب
                      </label>
                      <input
                        id="flt-sal"
                        type="number"
                        min="0"
                        value={minSalaryFilter}
                        onChange={(e) => setMinSalaryFilter(e.target.value)}
                        placeholder="مثال: 1000000"
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-[14px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="flt-date" className="block text-xs font-semibold text-slate-600 mb-1">
                        تاريخ النشر
                      </label>
                      <select
                        id="flt-date"
                        value={postedWithinFilter}
                        onChange={(e) => setPostedWithinFilter(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-[14px]"
                      >
                        <option value="all">أي وقت (الأحدث أولاً)</option>
                        <option value="24h">آخر 24 ساعة</option>
                        <option value="7d">آخر 7 أيام</option>
                        <option value="30d">آخر 30 يوماً</option>
                      </select>
                    </div>
                  </div>
                )}

                {hasActiveFilters && (
                  <div className="flex items-center justify-between text-[13px] pt-1">
                    <span className="text-slate-600">تم تطبيق خيارات بحث مخصصة</span>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="font-semibold text-[#0E6251] hover:underline cursor-pointer"
                    >
                      إعادة ضبط البحث
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Category Interactive Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`min-h-[40px] px-4 rounded-xl text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-[#0E6251] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0E6251]/40'
                  }`}
                >
                  الكل
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`min-h-[40px] px-4 rounded-xl text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-[#0E6251] text-white font-semibold'
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0E6251]/40'
                    }`}
                  >
                    {cat.nameAr}
                  </button>
                ))}
              </div>
            </section>

            {/* Commercial ad banner slot (only if admin published real ads) */}
            {ads.length > 0 && (
              <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-3">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      إعلان تجاري · {ads[0].sponsorName}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A]">
                      {ads[0].titleAr}
                    </h3>
                    {ads[0].descriptionAr && (
                      <p className="text-[14px] text-slate-600">{ads[0].descriptionAr}</p>
                    )}
                  </div>
                  {ads[0].linkUrl && (
                    <a
                      href={ads[0].linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-5 rounded-xl border border-slate-300 text-sm font-semibold text-[#0F172A] hover:bg-slate-50 inline-flex items-center justify-center shrink-0"
                    >
                      عرض التفاصيل
                    </a>
                  )}
                </div>
              </section>
            )}

            {/* Live Jobs Feed */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl font-bold text-[#0F172A]">
                  أحدث فرص العمل {cityFilter !== 'الكل' ? `في ${cityFilter}` : 'في سوريا'}
                </h2>
                <span className="text-[14px] text-slate-500 tabular-nums">
                  {loadingJobs ? '...' : `${jobs.length} إعلان`}
                </span>
              </div>

              {jobsError && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-[15px]">
                  {jobsError}
                </div>
              )}

              {loadingJobs ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-36 rounded-2xl bg-white border border-slate-200 animate-pulse"
                    />
                  ))}
                </div>
              ) : jobs.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EAF4F2] text-[#0E6251] flex items-center justify-center">
                    <Briefcase className="w-7 h-7" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0F172A]">
                    {hasActiveFilters
                      ? 'لا توجد فرص عمل مطابقة لخيارات البحث الحالية'
                      : `لا توجد إعلانات منشورة حالياً ${cityFilter !== 'الكل' ? `في ${cityFilter}` : ''}`}
                  </h3>
                  <p className="text-[15px] text-slate-600 max-w-md mx-auto leading-relaxed">
                    {hasActiveFilters
                      ? 'جرّب تغيير المنطقة أو إزالة بعض شروط التصفية لرؤية جميع الإعلانات المتاحة.'
                      : 'المنصة جاهزة لاستقبال الإعلانات الحقيقية فقط (لا نعرض بيانات وهمية). إذا كنت صاحب عمل أو ورشة، ابدأ بنشر أول فرصة عمل الآن.'}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="min-h-[46px] px-6 rounded-xl border border-slate-300 text-slate-800 text-[15px] font-semibold cursor-pointer"
                      >
                        عرض جميع المحافظات والفئات
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={openPostJob}
                          className="min-h-[46px] px-6 rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] text-white text-[15px] font-semibold cursor-pointer"
                        >
                          نشر أول فرصة عمل
                        </button>
                        {!user && (
                          <button
                            type="button"
                            onClick={() => openAuth('register')}
                            className="min-h-[46px] px-6 rounded-xl border border-slate-300 text-slate-800 text-[15px] font-semibold cursor-pointer"
                          >
                            التسجيل كباحث عن عمل
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5">
                  {jobs.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      onSelect={(j) => setSelectedJob(j)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Editorial Showcase of Aleppo Sectors */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('technicians');
                    document
                      .getElementById('jobs-search-section')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="group text-right bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-[#0E6251]/45 transition-colors cursor-pointer flex flex-col"
                >
                  <div className="h-52 w-full overflow-hidden bg-slate-200">
                    <img
                      src={TRADES_IMAGE_URL}
                      alt="أدوات النجارة والكهرباء والسباكة في ورشة حلبية"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-5 sm:p-6 space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-[#0F172A] group-hover:text-[#0E6251]">
                      المهن والحرف والورش الصناعية
                    </h3>
                    <p className="text-[14px] text-slate-600 leading-relaxed">
                      كهربائيون، سباكون، نجارون، حدادون، وعمال بناء ودهان في أحياء حلب والمدينة الصناعية بالشيخ نجار.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('drivers');
                    document
                      .getElementById('jobs-search-section')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="group text-right bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-[#0E6251]/45 transition-colors cursor-pointer flex flex-col"
                >
                  <div className="h-52 w-full overflow-hidden bg-slate-200">
                    <img
                      src={LOGISTICS_IMAGE_URL}
                      alt="نقل وتوصيل ومستودعات بضائع"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-5 sm:p-6 space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-[#0F172A] group-hover:text-[#0E6251]">
                      السائقون والتوزيع والمستودعات
                    </h3>
                    <p className="text-[14px] text-slate-600 leading-relaxed">
                      فرص مباشرة لسائقي الشاحنات والفانات وسيارات التوصيل وعمال التحميل والتنزيل وإدارة المخازن.
                    </p>
                  </div>
                </button>
              </div>
            </section>
          </>
        )}

        {view === 'categories' && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold text-[#0F172A]">
                أقسام فرص العمل والمهن
              </h1>
              <p className="text-[16px] text-slate-600">
                اختر مجالك لتصفح الوظائف المتاحة مباشرة في حلب وباقي المحافظات السورية.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat.id);
                    setView('home');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-right bg-white rounded-2xl border border-slate-200 hover:border-[#0E6251]/50 p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#EAF4F2] text-[#0E6251] flex items-center justify-center">
                      <CategoryIcon iconKey={cat.iconKey} className="w-5 h-5" />
                    </div>
                    <h2 className="font-display text-[17px] font-bold text-[#0F172A] leading-snug">
                      {cat.nameAr}
                    </h2>
                    <p className="text-[13px] text-slate-600 leading-relaxed">
                      {cat.descriptionAr}
                    </p>
                  </div>
                  <div className="text-[13px] font-semibold text-[#0E6251] tabular-nums">
                    {cat.activeJobsCount ?? 0} فرصة متاحة
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {view === 'plans' && (
          <PlansSection
            plans={plans}
            onStartAsEmployer={() => {
              if (!user) openAuth('register');
              else if (user.role === 'employer' || user.role === 'admin') openPostJob();
              else setView('home');
            }}
          />
        )}

        {view === 'profile' && (
          <ProfileView
            onNotify={notify}
            onLoggedOut={() => {
              setSelectedJob(null);
              setView('home');
              void loadJobs();
              notify('تم تسجيل الخروج بنجاح.');
            }}
          />
        )}

        {view === 'employer' && (
          <EmployerDashboard
            onOpenPostJob={openPostJob}
            onEditJob={handleEditJob}
            onNotify={notify}
            onJobsChanged={() => {
              void loadJobs();
              void loadTaxonomy();
            }}
            refreshKey={employerRefreshKey}
          />
        )}

        {view === 'admin' && user?.role === 'admin' && (
          <AdminDashboard
            onNotify={notify}
            onCategoriesChanged={() => void loadTaxonomy()}
            onDataChanged={() => {
              void loadJobs();
              void loadTaxonomy();
              void loadAds(cityFilter);
            }}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      <AuthModal
        open={authOpen}
        initialTab={authTab}
        onClose={() => setAuthOpen(false)}
        onSuccess={(msg) => {
          notify(msg);
          void loadJobs();
        }}
      />

      <JobFormModal
        open={jobFormOpen}
        categories={categories}
        defaultPhone={user?.phone || ''}
        defaultCity={user?.city || 'حلب'}
        editingJob={editingJob}
        onClose={() => {
          setJobFormOpen(false);
          setEditingJob(null);
        }}
        onSaved={handleJobSaved}
      />

      <JobDetailModal
        job={selectedJob}
        user={user}
        onClose={() => setSelectedJob(null)}
        onOpenAuth={() => {
          setSelectedJob(null);
          openAuth('register');
        }}
        onApplied={(jobId) => {
          setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, hasApplied: true } : j)));
        }}
        onEditJob={handleEditJob}
        onNotify={notify}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ShaghilniApp />
    </AuthProvider>
  );
}
