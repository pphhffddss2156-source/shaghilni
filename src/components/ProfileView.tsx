import React, { useEffect, useState } from 'react';
import { Camera, Download, FileText, LogOut, Phone, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { SeekerApplication, User } from '../types.ts';
import {
  ALEPPO_DISTRICTS,
  APPLICATION_STATUS_LABELS,
  formatFullDateAr,
  JOB_STATUS_LABELS,
  readFileAsDataUrl,
  ROLE_LABELS,
  SYRIAN_CITIES,
} from '../lib/constants.ts';
import { apiRequest, ApiError, downloadProtectedFile, resolveApiUrl } from '../lib/api.ts';

interface ProfileViewProps {
  onNotify: (msg: string, isError?: boolean) => void;
  onLoggedOut: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ onNotify, onLoggedOut }) => {
  const { user, setUserDirect, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [companyName, setCompanyName] = useState(user?.companyName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'حلب');
  const [district, setDistrict] = useState(user?.district || '');
  const [profession, setProfession] = useState(user?.profession || '');
  const [experienceYears, setExperienceYears] = useState(String(user?.experienceYears ?? 0));
  const [bio, setBio] = useState(user?.bio || '');
  const [sharePhoneConsent, setSharePhoneConsent] = useState(Boolean(user?.sharePhoneConsent));

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [applications, setApplications] = useState<SeekerApplication[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setCompanyName(user.companyName);
    setPhone(user.phone);
    setCity(user.city);
    setDistrict(user.district);
    setProfession(user.profession);
    setExperienceYears(String(user.experienceYears));
    setBio(user.bio);
    setSharePhoneConsent(user.sharePhoneConsent);

    if (user.role === 'seeker') {
      setLoadingApps(true);
      apiRequest<{ applications: SeekerApplication[] }>('/api/applications/mine')
        .then((res) => setApplications(res.applications))
        .catch((err) => {
          onNotify(
            err instanceof ApiError ? err.message : 'تعذر تحميل قائمة طلباتك.',
            true
          );
        })
        .finally(() => setLoadingApps(false));
    }
  }, [user, onNotify]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          companyName,
          phone,
          city,
          district,
          profession,
          experienceYears: Number(experienceYears) || 0,
          bio,
          sharePhoneConsent,
        }),
      });
      setUserDirect(res.user);
      onNotify('تم حفظ تحديثات الملف الشخصي بنجاح.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر حفظ التعديلات.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify('حجم الصورة يجب أن يكون أقل من 3 ميغابايت.', true);
      return;
    }
    setUploadingAvatar(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await apiRequest<{ user: User }>('/api/profile/avatar', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setUserDirect(res.user);
      onNotify('تم تحديث الصورة الشخصية.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر رفع الصورة.', true);
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleCvChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      onNotify('حجم ملف السيرة الذاتية يجب أن يكون أقل من 6 ميغابايت.', true);
      return;
    }
    setUploadingCv(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await apiRequest<{ user: User }>('/api/profile/cv', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      setUserDirect(res.user);
      onNotify('تم رفع السيرة الذاتية بنجاح.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'تعذر رفع السيرة الذاتية.', true);
    } finally {
      setUploadingCv(false);
      e.target.value = '';
    }
  };

  const handleLogout = async () => {
    await logout();
    onLoggedOut();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-20 h-20 rounded-2xl bg-[#EAF4F2] border border-[#0E6251]/20 overflow-hidden flex items-center justify-center text-[#0E6251] font-display text-2xl font-bold">
              {user.avatarUrl ? (
                <img
                  src={resolveApiUrl(user.avatarUrl)}
                  alt={user.fullName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                user.fullName.slice(0, 1)
              )}
            </div>
            <label
              className="absolute -bottom-1.5 -left-1.5 w-9 h-9 rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] text-white flex items-center justify-center cursor-pointer shadow-xs"
              title="تغيير الصورة الشخصية"
            >
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
                disabled={uploadingAvatar}
              />
            </label>
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              {user.fullName}
            </h1>
            <p className="text-[14px] text-slate-600">
              {ROLE_LABELS[user.role]} · {user.city}
              {user.district ? ` — ${user.district}` : ''}
            </p>
            {uploadingAvatar && (
              <p className="text-xs text-[#0E6251] mt-1">جاري رفع الصورة...</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          تسجيل الخروج
        </button>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-bold text-[#0F172A]">
          بيانات الحساب والخصوصية
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
              الاسم الكامل
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px]"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
              رقم الهاتف
            </label>
            <input
              id="prof-phone"
              type="tel"
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] text-right"
            />
          </div>
        </div>

        {user.role === 'employer' && (
          <div>
            <label htmlFor="prof-company" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
              اسم الشركة أو المعمل أو الورشة
            </label>
            <input
              id="prof-company"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px]"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-city" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
              المدينة
            </label>
            <select
              id="prof-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-[15px]"
            >
              {SYRIAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-district" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
              المنطقة أو الحي
            </label>
            <input
              id="prof-district"
              type="text"
              list="aleppo-districts-prof"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px]"
            />
            {city === 'حلب' && (
              <datalist id="aleppo-districts-prof">
                {ALEPPO_DISTRICTS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            )}
          </div>
        </div>

        {user.role === 'seeker' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-job" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  المهنة أو الحرفة
                </label>
                <input
                  id="prof-job"
                  type="text"
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px]"
                />
              </div>
              <div>
                <label htmlFor="prof-exp" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                  سنوات الخبرة
                </label>
                <input
                  id="prof-exp"
                  type="number"
                  min="0"
                  max="60"
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-[15px] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-bio" className="block text-[14px] font-semibold text-slate-800 mb-1.5">
                نبذة عن خبرتك ومهاراتك
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="اكتب بإيجاز الأعمال التي تجيدها، الشهادات، أو أوقات الفراغ للعمل..."
                className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-[15px]"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-[#0E6251] shrink-0" />
                <div>
                  <p className="text-[14px] font-semibold text-slate-800">
                    السيرة الذاتية (PDF أو Word)
                  </p>
                  <p className="text-[13px] text-slate-500">
                    {user.cvFilename || 'لم يتم إرفاق سيرة ذاتية بعد (اختياري)'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {user.cvUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadProtectedFile(user.cvUrl, user.cvFilename || 'cv.pdf').catch((e) =>
                        onNotify(e.message, true)
                      )
                    }
                    className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    تحميل
                  </button>
                )}
                <label className="min-h-[42px] px-4 rounded-xl bg-[#EAF4F2] hover:bg-[#dcebe8] text-[#0E6251] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  {uploadingCv ? 'جاري الرفع...' : user.cvUrl ? 'استبدال الملف' : 'رفع سيرة ذاتية'}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleCvChange}
                    className="hidden"
                    disabled={uploadingCv}
                  />
                </label>
              </div>
            </div>
          </>
        )}

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={sharePhoneConsent}
            onChange={(e) => setSharePhoneConsent(e.target.checked)}
            className="mt-1 w-5 h-5 accent-[#0E6251] shrink-0"
          />
          <span className="text-[14px] text-slate-700 leading-relaxed">
            أوافق على مشاركة رقم هاتفي مع أصحاب العمل الذين أتقدم على وظائفهم فقط.
          </span>
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] px-7 rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] disabled:opacity-60 text-white text-[15px] font-semibold cursor-pointer"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
          </button>
        </div>
      </form>

      {/* Seeker applications list */}
      {user.role === 'seeker' && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            الوظائف التي تقدمت عليها
          </h2>
          {loadingApps ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-slate-500">
              جاري تحميل طلباتك...
            </div>
          ) : applications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600">
              لم تتقدم على أي فرصة عمل بعد. تصفح الوظائف المتاحة وابدأ التقديم مجاناً.
            </div>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-[13px] text-slate-500">
                      {APPLICATION_STATUS_LABELS[app.status]} · {JOB_STATUS_LABELS[app.jobStatus]} ·{' '}
                      <span className="tabular-nums">{formatFullDateAr(app.createdAt)}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A]">
                      {app.jobTitle}
                    </h3>
                    <p className="text-[14px] text-slate-600">
                      {app.employerName} · {app.jobCity} — {app.jobDistrict}
                    </p>
                  </div>
                  {app.employerPhone && (
                    <a
                      href={`tel:${app.employerPhone}`}
                      className="min-h-[42px] px-4 rounded-xl bg-[#EAF4F2] text-[#0E6251] text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0"
                    >
                      <Phone className="w-4 h-4" />
                      <span dir="ltr">{app.employerPhone}</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
