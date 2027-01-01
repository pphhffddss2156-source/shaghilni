import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ALEPPO_DISTRICTS, SYRIAN_CITIES } from '../lib/constants.ts';
import { ApiError } from '../lib/api.ts';

interface AuthModalProps {
  open: boolean;
  initialTab: 'login' | 'register' | 'admin-setup';
  initialRole?: 'seeker' | 'employer';
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialTab,
  initialRole = 'seeker',
  onClose,
  onSuccess,
}) => {
  const {
    login,
    register,
    claimAdmin,
    hasAdmin,
    requiresBootstrapPasscode,
    bootstrapEnabled,
  } = useAuth();
  const [tab, setTab] = useState<'login' | 'register' | 'admin-setup'>(initialTab);
  const [role, setRole] = useState<'seeker' | 'employer'>('seeker');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('حلب');
  const [district, setDistrict] = useState('');
  const [profession, setProfession] = useState('');
  const [experienceYears, setExperienceYears] = useState('0');
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setRole(initialRole);
      setError('');
    } else {
      setPassword('');
      setBootstrapPasscode('');
    }
  }, [open, initialTab, initialRole]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const logged = await login(identifier, password);
      onSuccess?.(`أهلاً بعودتك، ${logged.fullName}`);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await register({
        role,
        fullName,
        companyName: role === 'employer' ? companyName : undefined,
        phone,
        email: email.trim() || undefined,
        password,
        city,
        district,
        profession: role === 'seeker' ? profession : undefined,
        experienceYears: role === 'seeker' ? Number(experienceYears) || 0 : 0,
      });
      onSuccess?.(`تم إنشاء حسابك بنجاح، أهلاً بك ${created.fullName}`);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إنشاء الحساب.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const admin = await claimAdmin({
        fullName,
        phone,
        email: email.trim() || undefined,
        password,
        bootstrapPasscode: bootstrapPasscode.trim() || undefined,
      });
      onSuccess?.(`تم تفعيل حساب المدير بنجاح، أهلاً بك ${admin.fullName}`);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تفعيل حساب المدير.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <h2 id="auth-modal-title" className="font-display text-xl font-bold text-[#0F172A]">
            {tab === 'login'
              ? 'تسجيل الدخول إلى شغلني'
              : tab === 'admin-setup'
                ? 'إعداد حساب المدير الأول'
                : 'إنشاء حساب جديد مجاناً'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="إغلاق النافذة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="mt-5 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError('');
            }}
            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'login'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            لدي حساب
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError('');
            }}
            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'register'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            حساب جديد
          </button>
        </div>

        {error && (
          <div
            className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-[14px] leading-relaxed"
            role="alert"
          >
            {error}
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-id" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                رقم الهاتف أو البريد الإلكتروني
              </label>
              <input
                id="login-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="مثال: 0944123456"
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-[#0E6251] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-pass" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="login-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور"
                  className="w-full min-h-[46px] px-4 pl-12 rounded-xl border border-slate-300 bg-white text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-[#0E6251] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute left-1 top-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] disabled:opacity-60 text-white text-[15px] font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'جاري تسجيل الدخول...' : 'دخول'}
            </button>

            {!hasAdmin && (
              <div className="pt-3 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setTab('admin-setup');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0E6251] hover:underline cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  لم يُعد حساب المدير بعد — تفعيل حساب المدير الأول
                </button>
              </div>
            )}
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            <div>
              <span className="block text-[14px] font-semibold text-slate-800 mb-2">
                نوع الحساب
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('seeker')}
                  className={`min-h-[48px] px-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    role === 'seeker'
                      ? 'border-[#0E6251] bg-[#EAF4F2] text-[#0E6251]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  باحث عن عمل (مجاني)
                </button>
                <button
                  type="button"
                  onClick={() => setRole('employer')}
                  className={`min-h-[48px] px-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    role === 'employer'
                      ? 'border-[#0E6251] bg-[#EAF4F2] text-[#0E6251]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  صاحب عمل أو شركة
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-name" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  الاسم الكامل *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: أحمد محمد"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  رقم الهاتف *
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09XXXXXXXX"
                  dir="ltr"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] text-right focus:border-[#0E6251] focus:outline-none"
                />
              </div>
            </div>

            {role === 'employer' && (
              <div>
                <label htmlFor="reg-company" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  اسم الشركة أو المعمل أو الورشة
                </label>
                <input
                  id="reg-company"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="مثال: معمل الشهباء للنسيج أو ورشة خاصة"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-city" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  المدينة *
                </label>
                <select
                  id="reg-city"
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
                <label htmlFor="reg-district" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  المنطقة أو الحي
                </label>
                <input
                  id="reg-district"
                  type="text"
                  list="aleppo-districts-auth"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="مثال: الحمدانية، الشيخ نجار"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                />
                {city === 'حلب' && (
                  <datalist id="aleppo-districts-auth">
                    {ALEPPO_DISTRICTS.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                )}
              </div>
            </div>

            {role === 'seeker' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-prof" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                    المهنة أو الحرفة
                  </label>
                  <input
                    id="reg-prof"
                    type="text"
                    value={profession}
                    onChange={(e) => setProfession(e.target.value)}
                    placeholder="مثال: سائق شاحنة، كهربائي، عامل معمل"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-exp" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                    سنوات الخبرة
                  </label>
                  <input
                    id="reg-exp"
                    type="number"
                    min="0"
                    max="60"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] tabular-nums focus:border-[#0E6251] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="reg-email" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                البريد الإلكتروني (اختياري)
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                dir="ltr"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] text-right focus:border-[#0E6251] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-pass" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                كلمة المرور * (6 أحرف على الأقل)
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="اختر كلمة مرور قوية"
                  className="w-full min-h-[46px] px-3.5 pl-12 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute left-1 top-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 cursor-pointer"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <p className="text-[13px] text-slate-500 leading-relaxed">
              لن يظهر رقم هاتفك للعامة دون موافقتك. استخدام منصة شغلني مجاني تماماً للباحثين عن عمل.
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] disabled:opacity-60 text-white text-[15px] font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'جاري إنشاء الحساب...' : 'إنشاء الحساب'}
            </button>
          </form>
        )}

        {tab === 'admin-setup' && !hasAdmin && (
          !bootstrapEnabled ? (
            <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[14px] leading-relaxed">
              تم تعطيل إنشاء حساب المدير الأول تلقائياً في بيئة الإنتاج حتى يتم ضبط المتغير البيئي{' '}
              <code className="font-mono text-xs px-1 py-0.5 bg-white rounded">ADMIN_BOOTSTRAP_PASSCODE</code>{' '}
              في إعدادات الاستضافة.
            </div>
          ) : (
            <form onSubmit={handleClaimAdmin} className="mt-5 space-y-4">
              <p className="text-[14px] text-slate-600 leading-relaxed bg-[#EAF4F2] border border-[#0E6251]/20 rounded-xl p-3.5">
                إعداد لمرة واحدة فقط: أنشئ حساب مدير المنصة الأساسي لمراجعة الإعلانات وإدارة المستخدمين والبلاغات. بعد إنشاء هذا الحساب يُغلق هذا الخيار نهائياً.
              </p>
              <div>
                <label htmlFor="adm-name" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  الاسم الكامل للمدير *
                </label>
                <input
                  id="adm-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="adm-phone" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  رقم الهاتف *
                </label>
                <input
                  id="adm-phone"
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09XXXXXXXX"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] text-right focus:border-[#0E6251] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="adm-pass" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  كلمة المرور * (10 أحرف على الأقل مع أحرف إنجليزية وأرقام)
                </label>
                <input
                  id="adm-pass"
                  type="password"
                  required
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                />
              </div>
              {requiresBootstrapPasscode && (
                <div>
                  <label htmlFor="adm-code" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                    رمز تفعيل المدير (من متغيرات البيئة) *
                  </label>
                  <input
                    id="adm-code"
                    type="password"
                    required
                    value={bootstrapPasscode}
                    onChange={(e) => setBootstrapPasscode(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] focus:border-[#0E6251] focus:outline-none"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] disabled:opacity-60 text-white text-[15px] font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'جاري التفعيل...' : 'تفعيل حساب المدير'}
              </button>
            </form>
          )
        )}
      </div>
    </div>
  );
};
