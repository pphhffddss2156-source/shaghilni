import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.env.DATA_DIR || './data');
export const uploadsDir = path.join(dataDir, 'uploads');
const dbPath = path.join(dataDir, 'shaghilni.sqlite');

fs.mkdirSync(uploadsDir, { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('seeker', 'employer', 'admin')),
      full_name TEXT NOT NULL,
      company_name TEXT DEFAULT '',
      phone TEXT NOT NULL UNIQUE,
      email TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'حلب',
      district TEXT NOT NULL DEFAULT '',
      profession TEXT DEFAULT '',
      experience_years INTEGER NOT NULL DEFAULT 0,
      bio TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      cv_url TEXT DEFAULT '',
      cv_filename TEXT DEFAULT '',
      share_phone_consent INTEGER NOT NULL DEFAULT 0,
      is_suspended INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name_ar TEXT NOT NULL UNIQUE,
      description_ar TEXT NOT NULL DEFAULT '',
      icon_key TEXT NOT NULL DEFAULT 'briefcase',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      employer_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      salary_min INTEGER,
      salary_max INTEGER,
      salary_currency TEXT NOT NULL DEFAULT 'SYP',
      salary_note TEXT DEFAULT '',
      work_hours TEXT NOT NULL DEFAULT '',
      job_type TEXT NOT NULL CHECK (job_type IN ('daily', 'temporary', 'permanent')),
      experience_required TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL,
      show_phone_public INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending_review', 'active', 'closed', 'rejected')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      content_fingerprint TEXT NOT NULL,
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (employer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_status_created ON jobs(status, is_featured, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_jobs_city_category ON jobs(city, category_id);
    CREATE INDEX IF NOT EXISTS idx_jobs_employer ON jobs(employer_id);
    CREATE INDEX IF NOT EXISTS idx_jobs_fingerprint ON jobs(content_fingerprint, created_at DESC);

    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      seeker_id TEXT NOT NULL,
      cover_note TEXT NOT NULL DEFAULT '',
      share_phone INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'accepted', 'rejected')),
      created_at TEXT NOT NULL,
      UNIQUE(job_id, seeker_id),
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (seeker_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_applications_seeker ON applications(seeker_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      reporter_id TEXT,
      reason TEXT NOT NULL CHECK (reason IN ('fake', 'duplicate', 'spam', 'offensive', 'scam', 'other')),
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS monetization_plans (
      id TEXT PRIMARY KEY,
      name_ar TEXT NOT NULL,
      target_ar TEXT NOT NULL,
      price_label TEXT NOT NULL,
      cadence_ar TEXT NOT NULL,
      features_json TEXT NOT NULL,
      is_recommended INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ad_banners (
      id TEXT PRIMARY KEY,
      sponsor_name TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      target_city TEXT NOT NULL DEFAULT 'الكل',
      link_url TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  seedStructuralTaxonomy();
}

/**
 * Seeds ONLY structural reference taxonomy (the 8 job categories requested by the user)
 * and the optional future commercial plans catalog. Zero fake jobs or fake users are seeded.
 */
function seedStructuralTaxonomy(): void {
  const now = new Date().toISOString();

  const categories = [
    {
      id: 'drivers',
      name_ar: 'سائقو الشاحنات والسيارات والتوصيل',
      description_ar: 'شاحنات، فان توزيع، سيارات خاصة، دراجات توصيل',
      icon_key: 'truck',
      sort_order: 1,
    },
    {
      id: 'factories',
      name_ar: 'عمال المعامل والمصانع',
      description_ar: 'خطوط الإنتاج، النسيج، الغذائيات، البلاستيك، التعبئة',
      icon_key: 'factory',
      sort_order: 2,
    },
    {
      id: 'construction',
      name_ar: 'عمال البناء والدهان والحدادة والنجارة',
      description_ar: 'ورش البناء، الديكور، النجارة، الحدادة، الألمنيوم',
      icon_key: 'hammer',
      sort_order: 3,
    },
    {
      id: 'technicians',
      name_ar: 'الكهربائيون والسباكون والفنيون',
      description_ar: 'كهرباء، تمديدات صحية، تكييف وتبريد، طاقة شمسية، صيانة',
      icon_key: 'wrench',
      sort_order: 4,
    },
    {
      id: 'hospitality',
      name_ar: 'عمال المطاعم والمقاهي والفنادق',
      description_ar: 'طباخون، مساعدو مطبخ، نادلون، نظافة وضيافة',
      icon_key: 'utensils',
      sort_order: 5,
    },
    {
      id: 'warehouses',
      name_ar: 'عمال التحميل والتنزيل والمستودعات',
      description_ar: 'مراقبو مخازن، تحميل وتنزيل، ترتيب بضائع وشحن',
      icon_key: 'package',
      sort_order: 6,
    },
    {
      id: 'office',
      name_ar: 'الوظائف الإدارية والمكتبية',
      description_ar: 'محاسبة، سكرتارية، مبيعات، خدمة عملاء، إدارة مخزون',
      icon_key: 'briefcase',
      sort_order: 7,
    },
    {
      id: 'daily',
      name_ar: 'فرص العمل اليومية والمؤقتة والدائمة',
      description_ar: 'أعمال يومية فورية، مشاريع موسمية، عقود عمل دائمة',
      icon_key: 'clock',
      sort_order: 8,
    },
  ];

  const insertCat = db.prepare(`
    INSERT OR IGNORE INTO categories (id, name_ar, description_ar, icon_key, sort_order, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);
  for (const cat of categories) {
    insertCat.run(cat.id, cat.name_ar, cat.description_ar, cat.icon_key, cat.sort_order, now);
  }

  const plans = [
    {
      id: 'seeker-free',
      name_ar: 'الباحث عن عمل',
      target_ar: 'مجانية بالكامل للعمال والحرفيين والسائقين',
      price_label: '0 ل.س',
      cadence_ar: 'دائماً ومجاناً',
      is_recommended: 0,
      sort_order: 1,
      features: [
        'إنشاء ملف شخصي وإضافة المهارات والسيرة الذاتية',
        'البحث وتصفية جميع فرص العمل في حلب وسوريا',
        'التقديم المباشر دون أي عمولات أو رسوم',
        'حماية كاملة لرقم الهاتف وعدم إظهاره دون موافقتك',
      ],
    },
    {
      id: 'featured-job',
      name_ar: 'إعلان وظيفة مميز',
      target_ar: 'لأصحاب العمل والورش الراغبين بسرعة الوصول للعمال',
      price_label: 'خطة مستقبلية',
      cadence_ar: 'لكل إعلان · اختياري',
      is_recommended: 1,
      sort_order: 2,
      features: [
        'تثبيت الإعلان في أعلى نتائج البحث داخل المدينة',
        'إبراز واضح بعبارة «إعلان مميز» دون إزعاج',
        'مشاركة الإعلان ضمن قسم الفرص العاجلة',
        'إدارة وتعديل وإغلاق الإعلان في أي وقت',
      ],
    },
    {
      id: 'company-pro',
      name_ar: 'اشتراك الشركات والمعامل',
      target_ar: 'للمعامل والمصانع والمؤسسات ذات التوظيف المستمر',
      price_label: 'خطة مستقبلية',
      cadence_ar: 'شهري · اختياري',
      is_recommended: 0,
      sort_order: 3,
      features: [
        'نشر عدد مرن من الإعلانات الوظيفية شهرياً',
        'مساحة إعلانية تجارية اختيارية داخل المحافظة',
        'لوحة متابعة مرتبة للمتقدمين وسيرهم الذاتية',
        'أولوية المراجعة والدعم الفني من فريق شغلني',
      ],
    },
  ];

  const insertPlan = db.prepare(`
    INSERT OR IGNORE INTO monetization_plans
      (id, name_ar, target_ar, price_label, cadence_ar, features_json, is_recommended, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  for (const plan of plans) {
    insertPlan.run(
      plan.id,
      plan.name_ar,
      plan.target_ar,
      plan.price_label,
      plan.cadence_ar,
      JSON.stringify(plan.features),
      plan.is_recommended,
      plan.sort_order
    );
  }
}

export function cleanExpiredSessions(): void {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
}
