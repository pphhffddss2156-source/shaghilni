import { ApplicationStatus, JobStatus, JobType, ReportReason, UserRole } from '../types.ts';

export const SYRIAN_CITIES = [
  'حلب',
  'دمشق',
  'ريف دمشق',
  'حمص',
  'حماة',
  'اللاذقية',
  'طرطوس',
  'إدلب',
  'درعا',
  'السويداء',
  'دير الزور',
  'الحسكة',
  'الرقة',
  'القنيطرة',
] as const;

export const ALEPPO_DISTRICTS = [
  'الحمدانية',
  'الجميلية',
  'السبيل',
  'سيف الدولة',
  'الأعظمية',
  'الشهباء الجديدة',
  'الموكامبو',
  'المارتيني',
  'العزيزية',
  'السليمانية',
  'صلاح الدين',
  'المشهد',
  'الأنصاري',
  'الشيخ نجار (المدينة الصناعية)',
  'الليرمون',
  'العرقوب',
  'الشيخ مقصود',
  'هنانو',
  'بستان القصر',
  'حلب القديمة',
  'الراموسة',
  'ريف حلب الشمالي',
  'ريف حلب الغربي',
  'ريف حلب الشرقي',
] as const;

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  daily: 'يومي',
  temporary: 'مؤقت',
  permanent: 'دائم',
};

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  pending_review: 'بانتظار المراجعة',
  active: 'متاح',
  closed: 'مغلق',
  rejected: 'مرفوض',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  seeker: 'باحث عن عمل',
  employer: 'صاحب عمل',
  admin: 'مدير المنصة',
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  submitted: 'تم الإرسال',
  reviewed: 'تمت المراجعة',
  accepted: 'مقبول للتواصل',
  rejected: 'غير مناسب حالياً',
};

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  fake: 'إعلان وهمي أو غير حقيقي',
  duplicate: 'إعلان مكرر',
  scam: 'محاولة احتيال أو طلب أموال من الباحث',
  spam: 'محتوى دعائي مزعج',
  offensive: 'محتوى مسيء أو مخالف',
  other: 'سبب آخر',
};

export function formatSalary(
  min: number | null,
  max: number | null,
  currency: 'SYP' | 'USD',
  note?: string
): string {
  const unit = currency === 'USD' ? 'دولار' : 'ل.س';
  const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n);
  if (min !== null && max !== null && max > min) {
    return `${fmt(min)} - ${fmt(max)} ${unit}`;
  }
  if (min !== null) {
    return `${fmt(min)} ${unit}`;
  }
  if (max !== null) {
    return `حتى ${fmt(max)} ${unit}`;
  }
  return note?.trim() || 'يُتفق عليه عند التواصل';
}

export function formatRelativeDateAr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? 'منذ ساعة' : `منذ ${hours} ساعات`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'أمس';
  if (days < 7) return `منذ ${days} أيام`;
  return new Intl.DateTimeFormat('ar-SY', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatFullDateAr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ar-SY', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة الملف.'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف.'));
    reader.readAsDataURL(file);
  });
}

export const HERO_IMAGE_URL = '/src/assets/images/hero_aleppo_work_1798741853499.jpg';
export const TRADES_IMAGE_URL = '/src/assets/images/trades_craft_workshop_1798741853663.jpg';
export const LOGISTICS_IMAGE_URL = '/src/assets/images/logistics_delivery_scene_1798741852007.jpg';
