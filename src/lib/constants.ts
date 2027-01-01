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

export const QUICK_FILTER_CITIES = [
  'الكل',
  'حلب',
  'دمشق',
  'حمص',
  'اللاذقية',
  'حماة',
] as const;

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  permanent: 'دوام كامل',
  temporary: 'دوام جزئي',
  daily: 'يومي',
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

export interface CountryCodeOption {
  code: string;
  labelAr: string;
  placeholder: string;
}

export const WHATSAPP_COUNTRY_CODES: CountryCodeOption[] = [
  { code: '+963', labelAr: 'سوريا', placeholder: '944123456' },
  { code: '+90', labelAr: 'تركيا', placeholder: '5321234567' },
  { code: '+961', labelAr: 'لبنان', placeholder: '70123456' },
  { code: '+962', labelAr: 'الأردن', placeholder: '791234567' },
  { code: '+964', labelAr: 'العراق', placeholder: '7701234567' },
  { code: '+966', labelAr: 'السعودية', placeholder: '501234567' },
  { code: '+971', labelAr: 'الإمارات', placeholder: '501234567' },
  { code: '+20', labelAr: 'مصر', placeholder: '1001234567' },
  { code: '+974', labelAr: 'قطر', placeholder: '55123456' },
  { code: '+965', labelAr: 'الكويت', placeholder: '50123456' },
  { code: '+49', labelAr: 'ألمانيا', placeholder: '1512345678' },
  { code: '+46', labelAr: 'السويد', placeholder: '701234567' },
  { code: '+31', labelAr: 'هولندا', placeholder: '612345678' },
];

export function toAsciiDigits(raw: string): string {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (const ch of String(raw || '')) {
    const aIdx = arabicDigits.indexOf(ch);
    if (aIdx >= 0) {
      out += String(aIdx);
      continue;
    }
    const pIdx = persianDigits.indexOf(ch);
    if (pIdx >= 0) {
      out += String(pIdx);
      continue;
    }
    out += ch;
  }
  return out;
}

export function splitPhoneCountryCode(phone: string): { countryCode: string; localNumber: string } {
  const cleaned = toAsciiDigits(phone).trim();
  if (!cleaned) return { countryCode: '+963', localNumber: '' };

  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return { countryCode: '+963', localNumber: '' };

  const normalizedDigits = digits.startsWith('00') ? digits.slice(2) : digits;

  // Match longest known calling code first
  const sortedCodes = [...WHATSAPP_COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  for (const opt of sortedCodes) {
    const codeDigits = opt.code.slice(1);
    if (normalizedDigits.startsWith(codeDigits) && normalizedDigits.length > codeDigits.length) {
      return {
        countryCode: opt.code,
        localNumber: normalizedDigits.slice(codeDigits.length).replace(/^0+/, ''),
      };
    }
  }

  // Local Syrian mobile format 09XXXXXXXX
  if (digits.startsWith('09') && digits.length === 10) {
    return { countryCode: '+963', localNumber: digits.slice(1) };
  }

  return { countryCode: '+963', localNumber: digits.replace(/^0+/, '') };
}

export function combineWhatsAppPhone(countryCode: string, localNumber: string): string {
  const codeDigits = toAsciiDigits(countryCode).replace(/\D/g, '');
  let localDigits = toAsciiDigits(localNumber).replace(/\D/g, '');
  if (!localDigits) return '';

  // Avoid duplicating the country code if the user pasted a full international number
  if (localDigits.startsWith(`00${codeDigits}`)) {
    localDigits = localDigits.slice(codeDigits.length + 2);
  } else if (localDigits.startsWith(codeDigits) && localDigits.length > 9) {
    localDigits = localDigits.slice(codeDigits.length);
  }

  // Strip trunk leading zero (e.g. 0944... -> 944..., 0532... -> 532...)
  localDigits = localDigits.replace(/^0+/, '');
  if (!localDigits) return '';

  return `+${codeDigits}${localDigits}`;
}

export function buildWhatsAppUrl(phone: string, jobTitle: string): string | null {
  const converted = toAsciiDigits(phone).trim();
  let digits = converted.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('09') && digits.length === 10) {
    digits = `963${digits.slice(1)}`;
  }

  // Strip accidental trunk zero after Syria (+963) or Turkey (+90) codes
  if (digits.startsWith('9630') && digits.length === 13) {
    digits = `963${digits.slice(4)}`;
  } else if (digits.startsWith('900') && digits.length === 13) {
    digits = `90${digits.slice(3)}`;
  }

  if (digits.length < 7 || digits.length > 15) return null;
  const text = `مرحباً، رأيت إعلان وظيفة ${jobTitle} على تطبيق شغلني وأود التقديم عليها`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const HERO_IMAGE_URL = '/src/assets/images/hero_aleppo_work_1798741853499.jpg';
export const TRADES_IMAGE_URL = '/src/assets/images/trades_craft_workshop_1798741853663.jpg';
export const LOGISTICS_IMAGE_URL = '/src/assets/images/logistics_delivery_scene_1798741852007.jpg';
