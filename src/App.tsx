import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  MapPin,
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
  QUICK_FILTER_CITIES,
  SYRIAN_CITIES,
  TRADES_IMAGE_URL,
} from './lib/constants.ts';
import { loadFavoriteIds, saveFavoriteIds } from './lib/favorites.ts';
import { apiRequest, ApiError } from './lib/api.ts';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { JobCard } from './components/JobCard.tsx';
import { FavoritesView } from './components/FavoritesView.tsx';
import { CategoryIcon } from './components/CategoryIcon.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { JobFormModal } from './components/JobFormModal.tsx';
import { JobDetailModal } from './components/JobDetailModal.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { EmployerDashboard } from './components/EmployerDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { PlansSection } from './components/PlansSection.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';

function ShaghilniApp() {
  const { user, hasAdmin } = useAuth();
  const [view, setView] = useState<AppView>('home');

  const [categories, setCategories] = useState<Category[]>([]);
  const [plans, setPlans] = useState<MonetizationPlan[]>([]);
  const [ads, setAds] = useState<AdBanner[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [allJobs, setAllJobs] = useState<Job[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState('');

  // Saved favorites (localStorage per device)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteIds());

  // Search & filters (default to 'الكل' so all 6 sample jobs display immediately)
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('الكل');
  const [districtFilter, setDistrictFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [jobTypeFilter, setJobTypeFilter] = useState('all');
  const [minSalaryFilter, setMinSalaryFilter] = useState('');
  const [postedWithinFilter, setPostedWithinFilter] = useState('all');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modals & UI state
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'admin-setup'>('login');
  const [authRole, setAuthRole] = useState<'seeker' | 'employer'>('seeker');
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

  const toggleFavorite = useCallback(
    (jobId: string) => {
      setFavoriteIds((prev) => {
        const exists = prev.includes(jobId);
        const next = exists ? prev.filter((id) => id !== jobId) : [jobId, ...prev];
        saveFavoriteIds(next);
        notify(exists ? 'تمت إزالة الوظيفة من المفضلة.' : 'تم حفظ الوظيفة في المفضلة.');
        return next;
      });
    },
    [notify]
  );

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
        err instanceof ApiError ? err.message : 'تعذر تحميل تصنيفات المهن. يرجى إعادة المحاولة.',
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
      // optional ad banner failure should not interrupt browsing
    }
  }, []);

  const loadAllJobsSnapshot = useCallback(async () => {
    try {
      const res = await apiRequest<{ jobs: Job[] }>('/api/jobs?limit=100');
      setAllJobs(res.jobs);
    } catch {
      // handled in primary loadJobs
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
    void loadAllJobsSnapshot();
  }, [loadTaxonomy, loadAllJobsSnapshot]);

  useEffect(() => {
    void loadAds(cityFilter);
  }, [cityFilter, loadAds]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const openAuth = (
    tab: 'login' | 'register' | 'admin-setup' = 'login',
    role: 'seeker' | 'employer' = 'seeker'
  ) => {
    setAuthTab(tab);
    setAuthRole(role);
    setAuthOpen(true);
  };

  const openPostJob = () => {
    if (!user) {
      notify('سجّل حساب صاحب عمل في خطوة بسيطة لإضافة إعلان وظيفة جديد.');
      openAuth('register', 'employer');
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
    if (!editingJob) {
      handleResetFilters();
    }
    void loadJobs();
    void loadAllJobsSnapshot();
    void loadTaxonomy();
    setEmployerRefreshKey((k) => k + 1);
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(
      editingJob
        ? 'تم حفظ تعديلات الإعلان بنجاح.'
        : 'تم نشر إعلان الوظيفة بنجاح وظهر الآن في القائمة الرئيسية.'
    );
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
    if (next === 'home' || next === 'favorites') {
      void loadJobs();
      void loadAllJobsSnapshot();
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
    cityFilter !== 'الكل' ||
    Boolean(districtFilter.trim()) ||
    categoryFilter !== 'all' ||
    jobTypeFilter !== 'all' ||
    Boolean(minSalaryFilter.trim()) ||
    postedWithinFilter !== 'all';

  const favoriteSet = new Set(favoriteIds);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar
        view={view}
        onNavigate={handleNavigate}
        user={user}
        favoritesCount={favoriteIds.length}
        onOpenAuth={openAuth}
        onOpenPostJob={openPostJob}
      />

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed top-18 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] px-4 py-3.5 rounded-xl border text-[14px] font-semibold flex items-center justify-between gap-3 shadow-md ${
            toast.isError
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-[#0F2942] border-[#0F2942] text-white'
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
            {/* Dark Blue Hero Section — crisp white type + green CTA */}
            <section className="bg-[#0F2942] text-white">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                    <p className="text-[14px] font-semibold text-[#86EFAC]">
                      شغلني — منصة الوظائف وفرص العمل
                    </p>
                    <h1
                      className="font-display font-bold text-white leading-[1.24]"
                      style={{ fontSize: 'clamp(1.95rem, 3.6vw, 3rem)', textWrap: 'balance' }}
                    >
                      اعثر على وظيفتك المناسبة أو استقطب أصحاب المهن بسرعة وسهولة
                    </h1>
                    <p className="text-[15px] sm:text-[16px] text-slate-200 leading-relaxed max-w-xl">
                      تصفح فرص العمل المتنوعة للحرفيين والعمال، المطاعم والكافيهات، المبيعات والتسويق، البرمجة والتقنية، والتوصيل والنقل بواجهة عربية سهلة تناسب الهاتف.
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          document
                            .getElementById('jobs-search-section')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="min-h-[48px] px-6 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-[15px] font-semibold transition-colors cursor-pointer"
                      >
                        تصفح الوظائف المتاحة
                      </button>
                      <button
                        type="button"
                        onClick={openPostJob}
                        className="min-h-[48px] px-6 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white text-[15px] font-semibold transition-colors cursor-pointer"
                      >
                        أضف إعلان وظيفة
                      </button>
                      <PWAInstallButton />
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="relative h-60 sm:h-76 lg:h-full min-h-[250px] rounded-2xl overflow-hidden bg-[#173A5C]">
                      <img
                        src={HERO_IMAGE_URL}
                        alt="حرفيون وعمال في بيئة عمل احترافية"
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
                <div className="p-4 rounded-2xl bg-white border border-[#0F2942]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-[14px] text-[#0F2942]">
                    <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0" />
                    <span>
                      تشغيل أول للمنصة: يمكنك إعداد حساب المدير الأساسي لمراجعة الإعلانات والبلاغات.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAuth('admin-setup')}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F2942] hover:bg-[#173A5C] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    إعداد حساب المدير
                  </button>
                </div>
              </div>
            )}

            {/* Smart Search & Quick Filters Section */}
            <section
              id="jobs-search-section"
              className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-4 space-y-4"
            >
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-5 relative">
                    <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث عن وظيفة أو مهنة (كهربائي، باريستا، مبيعات، React...)"
                      aria-label="البحث عن وظيفة أو مهنة"
                      className="w-full min-h-[48px] pr-11 pl-4 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0F2942] focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <select
                      value={cityFilter}
                      onChange={(e) => {
                        setCityFilter(e.target.value);
                        setDistrictFilter('');
                      }}
                      aria-label="اختيار المدينة"
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0F2942] focus:outline-none"
                    >
                      <option value="الكل">كل المدن</option>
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
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px] focus:border-[#0F2942] focus:outline-none"
                    >
                      <option value="all">كل أنواع الدوام</option>
                      <option value="permanent">دوام كامل</option>
                      <option value="temporary">دوام جزئي</option>
                      <option value="daily">يومي</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedFilters((s) => !s)}
                      className={`w-full min-h-[48px] px-3 rounded-xl border text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        showAdvancedFilters
                          ? 'border-[#0F2942] bg-[#0F2942] text-white'
                          : 'border-slate-300 bg-white text-[#0F2942] hover:bg-slate-50'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                      تصفية أدق
                    </button>
                  </div>
                </div>

                {/* Quick City filter buttons */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-slate-500 whitespace-nowrap shrink-0 ml-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0F2942]" />
                    المدينة:
                  </span>
                  {QUICK_FILTER_CITIES.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => {
                        setCityFilter(city);
                        setDistrictFilter('');
                      }}
                      className={`min-h-[38px] px-3.5 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        cityFilter === city
                          ? 'bg-[#0F2942] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>

                {showAdvancedFilters && (
                  <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="flt-cat" className="block text-xs font-semibold text-slate-600 mb-1">
                        تصنيف المهنة
                      </label>
                      <select
                        id="flt-cat"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-[14px]"
                      >
                        <option value="all">كل التصنيفات</option>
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
                        placeholder="مثال: الحمدانية، المزة"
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
                        placeholder="مثال: 1500000"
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
                      className="font-semibold text-[#15803D] hover:underline cursor-pointer"
                    >
                      إعادة ضبط البحث
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Category Interactive Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`min-h-[42px] px-4 rounded-xl text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-[#15803D] text-white'
                      : 'bg-white border border-slate-200 text-[#0F2942] hover:border-[#0F2942]/40'
                  }`}
                >
                  كل التصنيفات
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`min-h-[42px] px-4 rounded-xl text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-[#15803D] text-white font-semibold'
                        : 'bg-white border border-slate-200 text-[#0F2942] hover:border-[#0F2942]/40'
                    }`}
                  >
                    {cat.nameAr}
                  </button>
                ))}
              </div>
            </section>

            {/* Commercial ad banner slot */}
            {ads.length > 0 && (
              <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-3">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      إعلان تجاري · {ads[0].sponsorName}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#0F2942]">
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
                      className="min-h-[42px] px-5 rounded-xl border border-slate-300 text-sm font-semibold text-[#0F2942] hover:bg-slate-50 inline-flex items-center justify-center shrink-0"
                    >
                      عرض التفاصيل
                    </a>
                  )}
                </div>
              </section>
            )}

            {/* Available Jobs Feed */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl font-bold text-[#0F2942]">
                  الوظائف المتاحة {cityFilter !== 'الكل' ? `في ${cityFilter}` : ''}
                </h2>
                <span className="text-[14px] font-medium text-slate-500 tabular-nums">
                  {loadingJobs ? '...' : `${jobs.length} وظيفة`}
                </span>
              </div>

              {jobsError && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-[15px]">
                  {jobsError}
                </div>
              )}

              {loadingJobs ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
                    />
                  ))}
                </div>
              ) : jobs.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ECFDF5] text-[#15803D] flex items-center justify-center">
                    <Briefcase className="w-7 h-7" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0F2942]">
                    {hasActiveFilters
                      ? 'لا توجد فرص عمل مطابقة لخيارات البحث الحالية'
                      : 'لا توجد إعلانات منشورة حالياً'}
                  </h3>
                  <p className="text-[15px] text-slate-600 max-w-md mx-auto leading-relaxed">
                    {hasActiveFilters
                      ? 'جرّب تغيير المدينة أو إزالة بعض شروط التصفية لرؤية جميع الوظائف المتاحة.'
                      : 'إذا كنت صاحب عمل أو شركة، يمكنك إضافة أول إعلان وظيفة الآن ليظهر مباشرة في القائمة.'}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="min-h-[46px] px-6 rounded-xl bg-[#0F2942] hover:bg-[#173A5C] text-white text-[15px] font-semibold cursor-pointer"
                      >
                        عرض جميع الوظائف
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={openPostJob}
                        className="min-h-[46px] px-6 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-[15px] font-semibold cursor-pointer"
                      >
                        أضف إعلان وظيفة
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {jobs.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      onSelect={(j) => setSelectedJob(j)}
                      isFavorite={favoriteSet.has(job.id)}
                      onToggleFavorite={toggleFavorite}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Editorial Sector Cards */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('technicians');
                    document
                      .getElementById('jobs-search-section')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="group text-right bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-[#0F2942]/40 transition-colors cursor-pointer flex flex-col"
                >
                  <div className="h-52 w-full overflow-hidden bg-slate-200">
                    <img
                      src={TRADES_IMAGE_URL}
                      alt="حرفيون ومهن يدوية وصناعية"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-5 sm:p-6 space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-[#0F2942] group-hover:text-[#15803D]">
                      الحرفيون والعمال والفنيون
                    </h3>
                    <p className="text-[14px] text-slate-600 leading-relaxed">
                      كهربائيون، طاقة شمسية، سباكون، نجارون، حدادون، وعمال بناء وورش صناعية.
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
                  className="group text-right bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-[#0F2942]/40 transition-colors cursor-pointer flex flex-col"
                >
                  <div className="h-52 w-full overflow-hidden bg-slate-200">
                    <img
                      src={LOGISTICS_IMAGE_URL}
                      alt="خدمات التوصيل والنقل والمستودعات"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-5 sm:p-6 space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-[#0F2942] group-hover:text-[#15803D]">
                      التوصيل والنقل والمستودعات
                    </h3>
                    <p className="text-[14px] text-slate-600 leading-relaxed">
                      سائقو الشاحنات والفانات وطلبات التوصيل السريعة وعمال التحميل وإدارة المخازن.
                    </p>
                  </div>
                </button>
              </div>
            </section>
          </>
        )}

        {view === 'favorites' && (
          <FavoritesView
            jobs={allJobs.length > 0 ? allJobs : jobs}
            favoriteIds={favoriteIds}
            loading={loadingJobs && allJobs.length === 0}
            onSelectJob={(j) => setSelectedJob(j)}
            onToggleFavorite={toggleFavorite}
            onBrowseJobs={() => handleNavigate('home')}
          />
        )}

        {view === 'categories' && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold text-[#0F2942]">
                تصنيفات الوظائف والمهن
              </h1>
              <p className="text-[16px] text-slate-600">
                اختر التصنيف المناسب لتصفح فرص العمل المتاحة مباشرة.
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
                  className="text-right bg-white rounded-2xl border border-slate-200 hover:border-[#0F2942]/45 p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0F2942] text-white flex items-center justify-center">
                      <CategoryIcon iconKey={cat.iconKey} className="w-5 h-5" />
                    </div>
                    <h2 className="font-display text-[17px] font-bold text-[#0F2942] leading-snug">
                      {cat.nameAr}
                    </h2>
                    <p className="text-[13px] text-slate-600 leading-relaxed">
                      {cat.descriptionAr}
                    </p>
                  </div>
                  <div className="text-[13px] font-semibold text-[#15803D] tabular-nums">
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
              void loadAllJobsSnapshot();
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
              void loadAllJobsSnapshot();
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
              void loadAllJobsSnapshot();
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
        initialRole={authRole}
        onClose={() => setAuthOpen(false)}
        onSuccess={(msg) => {
          notify(msg);
          void loadJobs();
          void loadAllJobsSnapshot();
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
        isFavorite={selectedJob ? favoriteSet.has(selectedJob.id) : false}
        onToggleFavorite={toggleFavorite}
        onClose={() => setSelectedJob(null)}
        onOpenAuth={() => {
          setSelectedJob(null);
          openAuth('register');
        }}
        onApplied={(jobId) => {
          setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, hasApplied: true } : j)));
          setAllJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, hasApplied: true } : j)));
        }}
        onEditJob={handleEditJob}
        onNotify={notify}
      />
      <OfflineIndicator />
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
