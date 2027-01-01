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
  seedSampleJobs();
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
    {
      id: 'sales',
      name_ar: 'مبيعات وتسويق',
      description_ar: 'مندوبو مبيعات، تسويق رقمي، خدمة عملاء، إدارة حسابات',
      icon_key: 'trending',
      sort_order: 9,
    },
    {
      id: 'tech',
      name_ar: 'برمجة وتقنية',
      description_ar: 'تطوير مواقع وتطبيقات، دعم فني، شبكات، تصميم UI/UX',
      icon_key: 'code',
      sort_order: 10,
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

/**
 * Idempotently seeds 6 diverse Arabic sample jobs requested by the user for initial showcase.
 * Uses a permanently non-loginable sample employer account and sets a one-time lock in system_meta
 * so deleted sample jobs are not re-created on server restarts.
 */
function seedSampleJobs(): void {
  const locked = db
    .prepare("SELECT value FROM system_meta WHERE key = 'sample_jobs_v1_seeded'")
    .get() as { value: string } | undefined;
  if (locked?.value) return;

  const existingJobsCount = (
    db.prepare('SELECT COUNT(*) AS c FROM jobs').get() as { c: number }
  ).c;
  const now = new Date();
  const isoAgo = (hours: number) => new Date(now.getTime() - hours * 3600 * 1000).toISOString();

  if (existingJobsCount === 0) {
    const sampleEmployerId = 'sample-employer-shaghilni';
    db.prepare(
      `INSERT OR IGNORE INTO users
        (id, role, full_name, company_name, phone, email, password_hash, city, district, is_suspended, created_at, updated_at)
       VALUES (?, 'employer', 'إدارة النماذج التجريبية', 'وظائف تجريبية - شغلني', '+963944000000', NULL, '!disabled-sample-account', 'حلب', 'الجميلية', 0, ?, ?)`
    ).run(sampleEmployerId, isoAgo(72), isoAgo(72));

    const samples = [
      {
        id: 'sample-job-electrician-aleppo',
        category_id: 'technicians',
        title: 'كهربائي وفني طاقة شمسية محترف',
        description:
          'المهام المطلوبة:\n- تركيب وصيانة منظومات الطاقة الشمسية والبطاريات والإنفرترات.\n- تنفيذ التمديدات الكهربائية المنزلية والتجارية وفحص الأعطال.\n\nالشروط المطلوبة:\n- خبرة عملية لا تقل عن سنتين في مجال الكهرباء أو الطاقة الشمسية.\n- الالتزام بالمواعيد والقدرة على العمل ضمن فريق ميداني.\n- يفضل من يملك عدة عمل أساسية.',
        city: 'حلب',
        district: 'الحمدانية',
        salary_min: 2200000,
        salary_max: 3000000,
        salary_currency: 'SYP',
        salary_note: 'راتب شهري + حوافز تركيب',
        work_hours: 'من 9 صباحاً حتى 5 مساءً',
        job_type: 'permanent',
        experience_required: 'سنتان على الأقل',
        contact_phone: '+963944000101',
        is_featured: 1,
        hoursAgo: 2,
      },
      {
        id: 'sample-job-barista-damascus',
        category_id: 'hospitality',
        title: 'باريستا ومقدم قهوة مختصة',
        description:
          'المهام المطلوبة:\n- تحضير المشروبات الساخنة والباردة والقهوة المختصة باحترافية.\n- الاهتمام بنظافة البار وتقديم خدمة راقية وسريعة للزبائن.\n\nالشروط المطلوبة:\n- خبرة سنة على الأقل في مجال الكافيهات.\n- لباقة في التعامل وحسن المظهر.\n- القدرة على العمل في الفترة المسائية.',
        city: 'دمشق',
        district: 'المزة',
        salary_min: 1400000,
        salary_max: 1800000,
        salary_currency: 'SYP',
        salary_note: 'أجر شهري + إكراميات',
        work_hours: 'مسائي (6 ساعات يومياً)',
        job_type: 'temporary',
        experience_required: 'سنة واحدة',
        contact_phone: '+963944000102',
        is_featured: 0,
        hoursAgo: 5,
      },
      {
        id: 'sample-job-sales-aleppo',
        category_id: 'sales',
        title: 'مندوب مبيعات وتسويق ميداني',
        description:
          'المهام المطلوبة:\n- زيارة المحلات والعملاء الجدد لتعريفهم بمنتجات الشركة.\n- متابعة الطلبيات الأسبوعية وإعداد تقارير المبيعات اليومية.\n\nالشروط المطلوبة:\n- مهارات تواصل وإقناع عالية ومعرفة جيدة بمناطق حلب.\n- خبرة سابقة في المبيعات أو التوزيع.\n- راتب ثابت مع عمولة مجزية على المبيعات.',
        city: 'حلب',
        district: 'الجميلية',
        salary_min: 1800000,
        salary_max: 2600000,
        salary_currency: 'SYP',
        salary_note: 'ثابت + عمولة مبيعات',
        work_hours: 'من 9 صباحاً حتى 4 مساءً',
        job_type: 'permanent',
        experience_required: 'سنة في المبيعات',
        contact_phone: '+963944000103',
        is_featured: 1,
        hoursAgo: 9,
      },
      {
        id: 'sample-job-react-dev-damascus',
        category_id: 'tech',
        title: 'مطور واجهات أمامية (React / TypeScript)',
        description:
          'المهام المطلوبة:\n- تطوير واجهات ويب متجاوبة وسريعة باستخدام React وTailwind CSS.\n- ربط الواجهات مع REST APIs وتحسين تجربة المستخدم على الهواتف.\n\nالشروط المطلوبة:\n- خبرة عملية لا تقل عن سنة في React وTypeScript.\n- إتقان تصميم الصفحات العربية (RTL).\n- إمكانية العمل عن بُعد أو من المكتب في أبو رمانة.',
        city: 'دمشق',
        district: 'أبو رمانة',
        salary_min: 450,
        salary_max: 700,
        salary_currency: 'USD',
        salary_note: 'راتب شهري حسب الخبرة',
        work_hours: 'دوام كامل مرن (8 ساعات)',
        job_type: 'permanent',
        experience_required: 'سنة إلى 3 سنوات',
        contact_phone: '+963944000104',
        is_featured: 0,
        hoursAgo: 14,
      },
      {
        id: 'sample-job-delivery-homs',
        category_id: 'drivers',
        title: 'سائق فان توصيل وطلبات سريعة',
        description:
          'المهام المطلوبة:\n- استلام وتوصيل الطلبات داخل أحياء مدينة حمص ومحيطها.\n- التأكد من سلامة البضائع وتسليم الفواتير في الوقت المحدد.\n\nالشروط المطلوبة:\n- شهادة قيادة سارية المفعول وخبرة في قيادة الفان أو السيارة الصغيرة.\n- أمانة ودقة في المواعيد.\n- الدفع يومي في نهاية كل وردية عمل.',
        city: 'حمص',
        district: 'الحمرا',
        salary_min: 100000,
        salary_max: 140000,
        salary_currency: 'SYP',
        salary_note: 'أجر يومي + بدل وقود',
        work_hours: '8 ساعات يومياً',
        job_type: 'daily',
        experience_required: 'شهادة سوق عمومية أو خاصة',
        contact_phone: '+963944000105',
        is_featured: 0,
        hoursAgo: 20,
      },
      {
        id: 'sample-job-factory-latakia',
        category_id: 'factories',
        title: 'فني تشغيل خط إنتاج وتعبئة غذائية',
        description:
          'المهام المطلوبة:\n- تشغيل ومراقبة آلات التعبئة والتغليف على خط الإنتاج.\n- التأكد من معايير الجودة والنظافة وسلامة المنتجات.\n\nالشروط المطلوبة:\n- جدية والتزام بأوقات الدوام والعمل بنظام الورديات.\n- خبرة مسبقة في المعامل تُعد ميزة إضافية.\n- المواصلات مؤمنة من وسط المدينة.',
        city: 'اللاذقية',
        district: 'الزراعة',
        salary_min: 1700000,
        salary_max: 2200000,
        salary_currency: 'SYP',
        salary_note: 'راتب شهري + مواصلات مؤمنة',
        work_hours: 'من 8 صباحاً حتى 4 مساءً',
        job_type: 'permanent',
        experience_required: 'غير مطلوبة (يوجد تدريب)',
        contact_phone: '+963944000106',
        is_featured: 0,
        hoursAgo: 28,
      },
    ];

    const insertJob = db.prepare(`
      INSERT OR IGNORE INTO jobs (
        id, employer_id, category_id, title, description, city, district,
        salary_min, salary_max, salary_currency, salary_note, work_hours,
        job_type, experience_required, contact_phone, show_phone_public,
        status, is_featured, content_fingerprint, views_count, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, 1,
        'active', ?, ?, 0, ?, ?
      )
    `);

    for (const s of samples) {
      const ts = isoAgo(s.hoursAgo);
      insertJob.run(
        s.id,
        sampleEmployerId,
        s.category_id,
        s.title,
        s.description,
        s.city,
        s.district,
        s.salary_min,
        s.salary_max,
        s.salary_currency,
        s.salary_note,
        s.work_hours,
        s.job_type,
        s.experience_required,
        s.contact_phone,
        s.is_featured,
        `sample:${s.id}`,
        ts,
        ts
      );
    }
  }

  db.prepare(
    "INSERT OR REPLACE INTO system_meta (key, value) VALUES ('sample_jobs_v1_seeded', ?)"
  ).run(now.toISOString());
}

export function cleanExpiredSessions(): void {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
}
