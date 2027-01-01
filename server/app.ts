import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import { cleanExpiredSessions, db, initDatabase, uploadsDir } from './db.ts';
import {
  buildJobFingerprint,
  checkRateLimit,
  generateSessionToken,
  hashPassword,
  hashToken,
  isSafeHttpUrl,
  isValidEmail,
  isValidPhone,
  maskPhone,
  normalizeMultiline,
  normalizePhone,
  normalizeText,
  parseDataUrlFile,
  safeResolveInDir,
  timingSafeEqualStr,
  verifyPassword,
} from './security.ts';

initDatabase();
cleanExpiredSessions();

interface AuthUser {
  id: string;
  role: 'seeker' | 'employer' | 'admin';
  full_name: string;
  company_name: string;
  phone: string;
  email: string | null;
  city: string;
  district: string;
  profession: string;
  experience_years: number;
  bio: string;
  avatar_url: string;
  cv_url: string;
  cv_filename: string;
  share_phone_consent: number;
  is_suspended: number;
  created_at: string;
  updated_at: string;
}

interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
  authViaCookie?: boolean;
}

const SESSION_DAYS = 7;
const SESSION_COOKIE_NAME = 'shaghilni_session';
const SESSION_MAX_AGE_SECONDS = SESSION_DAYS * 24 * 60 * 60;

const USER_PUBLIC_COLUMNS = `
  id, role, full_name, company_name, phone, email, city, district, profession,
  experience_years, bio, avatar_url, cv_url, cv_filename, share_phone_consent,
  is_suspended, created_at, updated_at
`;

function toClientUser(row: AuthUser) {
  return {
    id: row.id,
    role: row.role,
    fullName: row.full_name,
    companyName: row.company_name || '',
    phone: row.phone,
    email: row.email || '',
    city: row.city,
    district: row.district,
    profession: row.profession || '',
    experienceYears: Number(row.experience_years || 0),
    bio: row.bio || '',
    avatarUrl: row.avatar_url || '',
    cvUrl: row.cv_url || '',
    cvFilename: row.cv_filename || '',
    sharePhoneConsent: Boolean(row.share_phone_consent),
    isSuspended: Boolean(row.is_suspended),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'string') return out;
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return proto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const encoded = encodeURIComponent(token);
  const https = isHttpsRequest(req);
  const attrs = https
    ? [
        `${SESSION_COOKIE_NAME}=${encoded}`,
        'Path=/',
        `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
        'HttpOnly',
        'Secure',
        'SameSite=None',
        'Partitioned',
      ]
    : [
        `${SESSION_COOKIE_NAME}=${encoded}`,
        'Path=/',
        `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
        'HttpOnly',
        'SameSite=Strict',
      ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const attrs = https
    ? [
        `${SESSION_COOKIE_NAME}=`,
        'Path=/',
        'Max-Age=0',
        'HttpOnly',
        'Secure',
        'SameSite=None',
        'Partitioned',
      ]
    : [
        `${SESSION_COOKIE_NAME}=`,
        'Path=/',
        'Max-Age=0',
        'HttpOnly',
        'SameSite=Strict',
      ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function hasValidCsrfProof(req: Request): boolean {
  const xrw = String(req.headers['x-requested-with'] || '').trim();
  if (xrw === 'SHAGHILNI') return true;
  const originHeader = req.headers.origin;
  if (typeof originHeader !== 'string' || !originHeader.trim()) return false;
  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost) && originHost === expectedHost;
  } catch {
    return false;
  }
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 16 ? token : null;
}

function attachUserIfPresent(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const bearerToken = extractBearer(req);
  let token = bearerToken;
  let viaCookie = false;

  if (!token) {
    const cookies = parseCookies(req);
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    if (cookieToken && cookieToken.length >= 16) {
      token = cookieToken;
      viaCookie = true;
    }
  }

  if (!token) {
    next();
    return;
  }

  const tokenHash = hashToken(token);
  const now = new Date().toISOString();
  const session = db
    .prepare(
      `SELECT u.${USER_PUBLIC_COLUMNS.trim().replace(/,\s*/g, ', u.')}, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (AuthUser & { expires_at: string }) | undefined;

  if (session && session.expires_at > now && !session.is_suspended) {
    req.user = session;
    req.sessionTokenHash = tokenHash;
    req.authViaCookie = viaCookie;
  }
  next();
}

function enforceCookieCsrf(req: AuthedRequest, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  // Enforce CSRF proof on cookie-authenticated mutations
  if (req.authViaCookie && !hasValidCsrfProof(req)) {
    res.status(403).json({ error: 'تعذر التحقق من مصدر الطلب. يرجى إعادة تحميل الصفحة والمحاولة.' });
    return;
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً للمتابعة.' });
    return;
  }
  if (req.user.is_suspended) {
    res.status(403).json({ error: 'هذا الحساب موقوف حالياً. تواصل مع إدارة شغلني.' });
    return;
  }
  next();
}

function requireRole(...roles: Array<'seeker' | 'employer' | 'admin'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً للمتابعة.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'ليست لديك صلاحية تنفيذ هذا الإجراء.' });
      return;
    }
    next();
  };
}

function createSession(userId: string): string {
  const { token, tokenHash } = generateSessionToken();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return token;
}

function getAllowedOrigins(): Set<string> {
  const raw = String(process.env.ALLOWED_ORIGINS || '').trim();
  const allowed = new Set<string>();
  if (!raw) return allowed;
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed || trimmed === '*') continue;
    try {
      const parsed = new URL(trimmed);
      const isLocalHttp =
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
      if (parsed.protocol === 'https:' || isLocalHttp) {
        allowed.add(parsed.origin);
      }
    } catch {
      // ignore invalid origin entries
    }
  }
  return allowed;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Strict allowlist CORS (never wildcard) for cross-origin HTTPS clients such as Capacitor Android
  const allowedOrigins = getAllowedOrigins();
  app.use('/api', (req, res, next) => {
    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string' && originHeader.trim() && allowedOrigins.has(originHeader)) {
      res.setHeader('Access-Control-Allow-Origin', originHeader);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With'
      );
      if (req.method.toUpperCase() === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    } else if (req.method.toUpperCase() === 'OPTIONS') {
      res.status(403).end();
      return;
    }
    next();
  });

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '12mb' }));
  app.use('/api', attachUserIfPresent);
  app.use('/api', enforceCookieCsrf);

  // Health check
  app.get('/api/health', (_req, res) => {
    const jobCountRow = db
      .prepare("SELECT COUNT(*) AS count FROM jobs WHERE status = 'active'")
      .get() as { count: number };
    const categoryCountRow = db
      .prepare('SELECT COUNT(*) AS count FROM categories WHERE is_active = 1')
      .get() as { count: number };
    res.json({
      status: 'ok',
      activeJobs: Number(jobCountRow.count),
      activeCategories: Number(categoryCountRow.count),
    });
  });

  // Safe uploaded file serving (confined strictly to uploadsDir)
  app.get('/api/uploads/:filename', (req: AuthedRequest, res) => {
    const fileName = String(req.params.filename || '');
    const resolved = safeResolveInDir(uploadsDir, fileName);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'الملف غير موجود.' });
      return;
    }
    const ext = path.extname(fileName).toLowerCase();
    const isCv = fileName.startsWith('cv-');
    if (isCv) {
      // CVs require authenticated user (owner, employer who received application, or admin)
      if (!req.user) {
        res.status(401).json({ error: 'يرجى تسجيل الدخول لعرض السيرة الذاتية.' });
        return;
      }
      const urlPath = `/api/uploads/${fileName}`;
      const owner = db.prepare('SELECT id FROM users WHERE cv_url = ?').get(urlPath) as
        | { id: string }
        | undefined;
      if (!owner) {
        res.status(404).json({ error: 'السيرة الذاتية غير متوفرة.' });
        return;
      }
      if (req.user.role !== 'admin' && req.user.id !== owner.id) {
        const permitted = db
          .prepare(
            `SELECT a.id FROM applications a
             JOIN jobs j ON j.id = a.job_id
             WHERE a.seeker_id = ? AND j.employer_id = ?
             LIMIT 1`
          )
          .get(owner.id, req.user.id);
        if (!permitted) {
          res.status(403).json({ error: 'لا تملك صلاحية الاطلاع على هذه السيرة الذاتية.' });
          return;
        }
      }
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    }
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // ---------------------------------------------------------------------------
  // AUTH ROUTES
  // ---------------------------------------------------------------------------

  function isAdminBootstrapLocked(): boolean {
    const adminRow = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
      .get() as { count: number };
    if (Number(adminRow.count) > 0) return true;
    const metaRow = db
      .prepare("SELECT value FROM system_meta WHERE key = 'admin_bootstrap_locked_at'")
      .get() as { value: string } | undefined;
    return Boolean(metaRow?.value);
  }

  app.get('/api/auth/admin-status', (_req, res) => {
    const locked = isAdminBootstrapLocked();
    const envPasscode = (process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim();
    const isProd = process.env.NODE_ENV === 'production';
    const requiresBootstrapPasscode = Boolean(envPasscode);
    const bootstrapEnabled = !locked && (requiresBootstrapPasscode || !isProd);

    res.json({
      hasAdmin: locked,
      requiresBootstrapPasscode,
      bootstrapEnabled,
    });
  });

  app.post('/api/auth/claim-admin', (req, res) => {
    const ip = getClientIp(req);
    if (
      !checkRateLimit(`claim-admin:${ip}`, 5, 15 * 60 * 1000) ||
      !checkRateLimit('claim-admin:global', 20, 60 * 60 * 1000)
    ) {
      res.status(429).json({ error: 'محاولات كثيرة. يرجى الانتظار بضع دقائق ثم المحاولة.' });
      return;
    }

    // Reject immediately if admin bootstrap has already been permanently completed
    if (isAdminBootstrapLocked()) {
      res.status(409).json({ error: 'تم إعداد حساب المدير مسبقاً ولا يمكن تكرار العملية.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim();
    const isProd = process.env.NODE_ENV === 'production';

    // Fail closed in production when ADMIN_BOOTSTRAP_PASSCODE is not configured
    if (!envPasscode && isProd) {
      res.status(503).json({
        error: 'تم تعطيل إنشاء حساب المدير الأول في بيئة الإنتاج حتى يتم ضبط ADMIN_BOOTSTRAP_PASSCODE في متغيرات البيئة.',
      });
      return;
    }

    const bootstrapPasscode =
      typeof req.body?.bootstrapPasscode === 'string' ? req.body.bootstrapPasscode.trim() : '';

    if (envPasscode) {
      if (!bootstrapPasscode || !timingSafeEqualStr(bootstrapPasscode, envPasscode)) {
        res.status(403).json({ error: 'رمز تفعيل المدير غير صحيح أو مفقود.' });
        return;
      }
    }

    const fullName = normalizeText(req.body?.fullName, 100);
    const phone = normalizePhone(req.body?.phone);
    const emailRaw = normalizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل للمدير.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'يرجى إدخال رقم هاتف صحيح (مثال: 09XXXXXXXX).' });
      return;
    }
    if (emailRaw && !isValidEmail(emailRaw)) {
      res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة.' });
      return;
    }
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      res.status(400).json({
        error: 'يجب أن تتكون كلمة مرور المدير من 10 أحرف على الأقل وتتضمن أحرفاً إنجليزية وأرقاماً.',
      });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const pwHash = hashPassword(password);

    db.exec('BEGIN IMMEDIATE');
    try {
      if (isAdminBootstrapLocked()) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'تم إعداد حساب المدير مسبقاً ولا يمكن تكرار العملية.' });
        return;
      }
      const existingPhone = db
        .prepare('SELECT id FROM users WHERE phone = ?')
        .get(phone);
      if (existingPhone) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'رقم الهاتف مستخدم مسبقاً.' });
        return;
      }
      if (emailRaw) {
        const existingEmail = db
          .prepare('SELECT id FROM users WHERE email = ?')
          .get(emailRaw);
        if (existingEmail) {
          db.exec('ROLLBACK');
          res.status(409).json({ error: 'البريد الإلكتروني مستخدم مسبقاً.' });
          return;
        }
      }
      db.prepare(
        `INSERT INTO users
          (id, role, full_name, company_name, phone, email, password_hash, city, district, created_at, updated_at)
         VALUES (?, 'admin', ?, 'إدارة شغلني', ?, ?, ?, 'حلب', '', ?, ?)`
      ).run(id, fullName, phone, emailRaw || null, pwHash, now, now);
      db.prepare(
        "INSERT OR REPLACE INTO system_meta (key, value) VALUES ('admin_bootstrap_locked_at', ?)"
      ).run(now);
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'تعذر إنشاء حساب المدير.' });
      return;
    }

    const token = createSession(id);
    setSessionCookie(req, res, token);
    const created = db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`)
      .get(id) as unknown as AuthUser;
    res.status(201).json({ token, user: toClientUser(created) });
  });

  app.post('/api/auth/register', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`register:${ip}`, 20, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'تم تجاوز عدد محاولات التسجيل. يرجى المحاولة لاحقاً.' });
      return;
    }

    const roleRaw = req.body?.role;
    if (roleRaw !== 'seeker' && roleRaw !== 'employer') {
      res.status(400).json({ error: 'نوع الحساب يجب أن يكون باحثاً عن عمل أو صاحب عمل.' });
      return;
    }
    const fullName = normalizeText(req.body?.fullName, 100);
    const companyName = normalizeText(req.body?.companyName, 120);
    const phone = normalizePhone(req.body?.phone);
    const emailRaw = normalizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const city = normalizeText(req.body?.city, 60) || 'حلب';
    const district = normalizeText(req.body?.district, 80);
    const profession = normalizeText(req.body?.profession, 100);
    const expRaw = Number(req.body?.experienceYears ?? 0);
    const experienceYears = Number.isFinite(expRaw) ? Math.max(0, Math.min(60, Math.round(expRaw))) : 0;

    if (fullName.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل (حرفان على الأقل).' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'يرجى إدخال رقم هاتف سوري أو دولي صحيح (مثال: 09XXXXXXXX).' });
      return;
    }
    if (emailRaw && !isValidEmail(emailRaw)) {
      res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'يجب أن تكون كلمة المرور 6 أحرف على الأقل.' });
      return;
    }

    const existingPhone = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
    if (existingPhone) {
      res.status(409).json({ error: 'رقم الهاتف مسجل مسبقاً. يرجى تسجيل الدخول.' });
      return;
    }
    if (emailRaw) {
      const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(emailRaw);
      if (existingEmail) {
        res.status(409).json({ error: 'البريد الإلكتروني مسجل مسبقاً.' });
        return;
      }
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const pwHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users
        (id, role, full_name, company_name, phone, email, password_hash, city, district, profession, experience_years, share_phone_consent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      roleRaw,
      fullName,
      roleRaw === 'employer' ? companyName : '',
      phone,
      emailRaw || null,
      pwHash,
      city,
      district,
      roleRaw === 'seeker' ? profession : '',
      roleRaw === 'seeker' ? experienceYears : 0,
      now,
      now
    );

    const token = createSession(id);
    setSessionCookie(req, res, token);
    const created = db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`)
      .get(id) as unknown as AuthUser;
    res.status(201).json({ token, user: toClientUser(created) });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 30, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'محاولات تسجيل دخول كثيرة. يرجى الانتظار بضع دقائق.' });
      return;
    }

    const identifierRaw = normalizeText(req.body?.identifier, 160);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!identifierRaw || !password) {
      res.status(400).json({ error: 'يرجى إدخال رقم الهاتف أو البريد الإلكتروني وكلمة المرور.' });
      return;
    }

    const normalizedEmail = identifierRaw.toLowerCase();
    const normalizedPhone = normalizePhone(identifierRaw);

    const userRow = db
      .prepare(
        `SELECT ${USER_PUBLIC_COLUMNS}, password_hash FROM users
         WHERE phone = ? OR (email IS NOT NULL AND email = ?)`
      )
      .get(normalizedPhone || '__none__', normalizedEmail) as
      | (AuthUser & { password_hash: string })
      | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة. تأكد من الرقم وكلمة المرور.' });
      return;
    }
    if (userRow.is_suspended) {
      res.status(403).json({ error: 'تم إيقاف هذا الحساب من قِبل الإدارة.' });
      return;
    }

    const token = createSession(userRow.id);
    setSessionCookie(req, res, token);
    res.json({ token, user: toClientUser(userRow) });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    if (req.sessionTokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Safe session check returning { user: null } instead of 401 for guest page loads
  app.get('/api/auth/session', (req: AuthedRequest, res) => {
    res.json({ user: req.user ? toClientUser(req.user) : null });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: toClientUser(req.user!) });
  });

  app.put('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    const fullName = normalizeText(req.body?.fullName ?? u.full_name, 100);
    const companyName = normalizeText(req.body?.companyName ?? u.company_name, 120);
    const city = normalizeText(req.body?.city ?? u.city, 60) || 'حلب';
    const district = normalizeText(req.body?.district ?? u.district, 80);
    const profession = normalizeText(req.body?.profession ?? u.profession, 100);
    const bio = normalizeMultiline(req.body?.bio ?? u.bio, 1200);
    const expRaw = Number(req.body?.experienceYears ?? u.experience_years);
    const experienceYears = Number.isFinite(expRaw) ? Math.max(0, Math.min(60, Math.round(expRaw))) : 0;
    const sharePhoneConsent = req.body?.sharePhoneConsent ? 1 : 0;
    const phone =
      typeof req.body?.phone === 'string' && req.body.phone.trim()
        ? normalizePhone(req.body.phone)
        : u.phone;

    if (fullName.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'رقم الهاتف غير صحيح.' });
      return;
    }
    if (phone !== u.phone) {
      const taken = db.prepare('SELECT id FROM users WHERE phone = ? AND id != ?').get(phone, u.id);
      if (taken) {
        res.status(409).json({ error: 'رقم الهاتف الجديد مستخدم لحساب آخر.' });
        return;
      }
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE users
       SET full_name = ?, company_name = ?, phone = ?, city = ?, district = ?,
           profession = ?, experience_years = ?, bio = ?, share_phone_consent = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      fullName,
      companyName,
      phone,
      city,
      district,
      profession,
      experienceYears,
      bio,
      sharePhoneConsent,
      now,
      u.id
    );

    const updated = db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`)
      .get(u.id) as unknown as AuthUser;
    res.json({ user: toClientUser(updated) });
  });

  app.post('/api/profile/avatar', requireAuth, (req: AuthedRequest, res) => {
    const parsed = parseDataUrlFile(
      req.body?.dataUrl,
      { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' },
      3 * 1024 * 1024
    );
    if (!parsed) {
      res.status(400).json({ error: 'يرجى اختيار صورة بصيغة JPG أو PNG أو WebP وبحجم أقل من 3 ميغابايت.' });
      return;
    }
    const fileName = `avatar-${crypto.randomUUID()}${parsed.ext}`;
    const targetPath = safeResolveInDir(uploadsDir, fileName);
    if (!targetPath) {
      res.status(400).json({ error: 'اسم الملف غير صالح.' });
      return;
    }
    fs.writeFileSync(targetPath, parsed.buffer);

    // Clean previous avatar if local upload
    const prev = req.user!.avatar_url;
    if (prev && prev.startsWith('/api/uploads/avatar-')) {
      const oldResolved = safeResolveInDir(uploadsDir, prev.replace('/api/uploads/', ''));
      if (oldResolved && fs.existsSync(oldResolved)) {
        try { fs.unlinkSync(oldResolved); } catch { /* ignore */ }
      }
    }

    const avatarUrl = `/api/uploads/${fileName}`;
    db.prepare('UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?').run(
      avatarUrl,
      new Date().toISOString(),
      req.user!.id
    );
    const updated = db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`)
      .get(req.user!.id) as unknown as AuthUser;
    res.json({ user: toClientUser(updated) });
  });

  app.post('/api/profile/cv', requireAuth, (req: AuthedRequest, res) => {
    const parsed = parseDataUrlFile(
      req.body?.dataUrl,
      {
        'application/pdf': '.pdf',
        'application/msword': '.doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
      },
      6 * 1024 * 1024
    );
    if (!parsed) {
      res.status(400).json({ error: 'يرجى إرفاق ملف سيرة ذاتية بصيغة PDF أو Word وبحجم أقل من 6 ميغابايت.' });
      return;
    }
    const origName = normalizeText(req.body?.filename, 120) || `السيرة-الذاتية${parsed.ext}`;
    const fileName = `cv-${crypto.randomUUID()}${parsed.ext}`;
    const targetPath = safeResolveInDir(uploadsDir, fileName);
    if (!targetPath) {
      res.status(400).json({ error: 'اسم الملف غير صالح.' });
      return;
    }
    fs.writeFileSync(targetPath, parsed.buffer);

    const prev = req.user!.cv_url;
    if (prev && prev.startsWith('/api/uploads/cv-')) {
      const oldResolved = safeResolveInDir(uploadsDir, prev.replace('/api/uploads/', ''));
      if (oldResolved && fs.existsSync(oldResolved)) {
        try { fs.unlinkSync(oldResolved); } catch { /* ignore */ }
      }
    }

    const cvUrl = `/api/uploads/${fileName}`;
    db.prepare('UPDATE users SET cv_url = ?, cv_filename = ?, updated_at = ? WHERE id = ?').run(
      cvUrl,
      origName,
      new Date().toISOString(),
      req.user!.id
    );
    const updated = db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`)
      .get(req.user!.id) as unknown as AuthUser;
    res.json({ user: toClientUser(updated) });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC TAXONOMY, PLANS, ADS
  // ---------------------------------------------------------------------------

  app.get('/api/categories', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT c.id, c.name_ar, c.description_ar, c.icon_key, c.sort_order, c.is_active,
                COUNT(CASE WHEN j.status = 'active' THEN 1 END) AS active_jobs_count
         FROM categories c
         LEFT JOIN jobs j ON j.category_id = c.id
         WHERE c.is_active = 1
         GROUP BY c.id
         ORDER BY c.sort_order ASC, c.name_ar ASC`
      )
      .all() as Array<{
      id: string;
      name_ar: string;
      description_ar: string;
      icon_key: string;
      sort_order: number;
      is_active: number;
      active_jobs_count: number;
    }>;

    res.json({
      categories: rows.map((r) => ({
        id: r.id,
        nameAr: r.name_ar,
        descriptionAr: r.description_ar,
        iconKey: r.icon_key,
        sortOrder: Number(r.sort_order),
        isActive: Boolean(r.is_active),
        activeJobsCount: Number(r.active_jobs_count),
      })),
    });
  });

  app.get('/api/plans', (_req, res) => {
    const rows = db
      .prepare(
        'SELECT * FROM monetization_plans WHERE is_active = 1 ORDER BY sort_order ASC'
      )
      .all() as Array<{
      id: string;
      name_ar: string;
      target_ar: string;
      price_label: string;
      cadence_ar: string;
      features_json: string;
      is_recommended: number;
    }>;

    res.json({
      plans: rows.map((r) => ({
        id: r.id,
        nameAr: r.name_ar,
        targetAr: r.target_ar,
        priceLabel: r.price_label,
        cadenceAr: r.cadence_ar,
        isRecommended: Boolean(r.is_recommended),
        features: JSON.parse(r.features_json || '[]') as string[],
      })),
    });
  });

  app.get('/api/ads', (req, res) => {
    const city = normalizeText(req.query.city, 60);
    let rows: Array<{
      id: string;
      sponsor_name: string;
      title_ar: string;
      description_ar: string;
      target_city: string;
      link_url: string;
      created_at: string;
    }>;
    if (city && city !== 'الكل') {
      rows = db
        .prepare(
          `SELECT id, sponsor_name, title_ar, description_ar, target_city, link_url, created_at
           FROM ad_banners WHERE is_active = 1 AND (target_city = 'الكل' OR target_city = ?)
           ORDER BY created_at DESC LIMIT 6`
        )
        .all(city) as typeof rows;
    } else {
      rows = db
        .prepare(
          `SELECT id, sponsor_name, title_ar, description_ar, target_city, link_url, created_at
           FROM ad_banners WHERE is_active = 1
           ORDER BY created_at DESC LIMIT 6`
        )
        .all() as typeof rows;
    }
    res.json({
      ads: rows.map((r) => ({
        id: r.id,
        sponsorName: r.sponsor_name,
        titleAr: r.title_ar,
        descriptionAr: r.description_ar,
        targetCity: r.target_city,
        linkUrl: r.link_url || '',
        createdAt: r.created_at,
      })),
    });
  });

  // ---------------------------------------------------------------------------
  // JOBS ROUTES (SEARCH, FILTER, CREATE, UPDATE, CLOSE, DELETE)
  // ---------------------------------------------------------------------------

  function mapJobRow(
    r: Record<string, unknown>,
    viewer: AuthUser | undefined,
    viewerAppliedJobIds: Set<string>
  ) {
    const id = String(r.id);
    const employerId = String(r.employer_id);
    const isOwnerOrAdmin = viewer && (viewer.id === employerId || viewer.role === 'admin');
    const hasApplied = viewerAppliedJobIds.has(id);
    const showPhonePublic = Boolean(r.show_phone_public);
    const canSeePhone = Boolean(isOwnerOrAdmin || hasApplied || showPhonePublic);
    const rawPhone = String(r.contact_phone || '');

    return {
      id,
      employerId,
      employerName: String(r.company_name || r.employer_name || ''),
      categoryId: String(r.category_id),
      categoryName: String(r.category_name || ''),
      title: String(r.title),
      description: String(r.description),
      city: String(r.city),
      district: String(r.district || ''),
      salaryMin: r.salary_min === null || r.salary_min === undefined ? null : Number(r.salary_min),
      salaryMax: r.salary_max === null || r.salary_max === undefined ? null : Number(r.salary_max),
      salaryCurrency: String(r.salary_currency || 'SYP'),
      salaryNote: String(r.salary_note || ''),
      workHours: String(r.work_hours || ''),
      jobType: String(r.job_type) as 'daily' | 'temporary' | 'permanent',
      experienceRequired: String(r.experience_required || ''),
      contactPhone: canSeePhone ? rawPhone : '',
      maskedPhone: showPhonePublic ? maskPhone(rawPhone) : '',
      phoneVisibleRule: canSeePhone
        ? 'visible'
        : !showPhonePublic
          ? 'after_apply'
          : 'login_required',
      showPhonePublic,
      status: String(r.status) as 'pending_review' | 'active' | 'closed' | 'rejected',
      isFeatured: Boolean(r.is_featured),
      viewsCount: Number(r.views_count || 0),
      applicantsCount: Number(r.applicants_count || 0),
      hasApplied,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  app.get('/api/jobs', (req: AuthedRequest, res) => {
    const q = normalizeText(req.query.q, 100);
    const city = normalizeText(req.query.city, 60);
    const district = normalizeText(req.query.district, 80);
    const categoryId = normalizeText(req.query.categoryId, 60);
    const jobType = normalizeText(req.query.jobType, 30);
    const minSalaryRaw = req.query.minSalary ? Number(req.query.minSalary) : NaN;
    const postedWithin = normalizeText(req.query.postedWithin, 20);
    const limitRaw = req.query.limit ? Number(req.query.limit) : 40;
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, limitRaw)) : 40;

    const conditions: string[] = ["j.status = 'active'"];
    const params: Array<string | number> = [];

    if (q) {
      conditions.push(
        '(j.title LIKE ? OR j.description LIKE ? OR j.district LIKE ? OR j.city LIKE ? OR c.name_ar LIKE ? OR u.company_name LIKE ?)'
      );
      const like = `%${q}%`;
      params.push(like, like, like, like, like, like);
    }
    if (city && city !== 'الكل') {
      conditions.push('j.city = ?');
      params.push(city);
    }
    if (district) {
      conditions.push('j.district LIKE ?');
      params.push(`%${district}%`);
    }
    if (categoryId && categoryId !== 'all') {
      conditions.push('j.category_id = ?');
      params.push(categoryId);
    }
    if (jobType === 'daily' || jobType === 'temporary' || jobType === 'permanent') {
      conditions.push('j.job_type = ?');
      params.push(jobType);
    }
    if (Number.isFinite(minSalaryRaw) && minSalaryRaw > 0) {
      conditions.push('(COALESCE(j.salary_max, j.salary_min, 0) >= ?)');
      params.push(Math.round(minSalaryRaw));
    }
    if (postedWithin === '24h' || postedWithin === '7d' || postedWithin === '30d') {
      const msMap: Record<string, number> = {
        '24h': 24 * 60 * 60 * 1000,
        '7d': 7 * 24 * 60 * 60 * 1000,
        '30d': 30 * 24 * 60 * 60 * 1000,
      };
      const since = new Date(Date.now() - msMap[postedWithin]).toISOString();
      conditions.push('j.created_at >= ?');
      params.push(since);
    }

    const whereSql = conditions.join(' AND ');
    const rows = db
      .prepare(
        `SELECT j.*, c.name_ar AS category_name, u.full_name AS employer_name, u.company_name,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicants_count
         FROM jobs j
         JOIN categories c ON c.id = j.category_id
         JOIN users u ON u.id = j.employer_id
         WHERE ${whereSql}
         ORDER BY j.is_featured DESC, j.created_at DESC
         LIMIT ?`
      )
      .all(...params, limit) as Array<Record<string, unknown>>;

    const appliedSet = new Set<string>();
    if (req.user) {
      const apps = db
        .prepare('SELECT job_id FROM applications WHERE seeker_id = ?')
        .all(req.user.id) as Array<{ job_id: string }>;
      for (const a of apps) appliedSet.add(a.job_id);
    }

    res.json({ jobs: rows.map((r) => mapJobRow(r, req.user, appliedSet)) });
  });

  app.get('/api/jobs/mine', requireAuth, requireRole('employer', 'admin'), (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT j.*, c.name_ar AS category_name, u.full_name AS employer_name, u.company_name,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicants_count
         FROM jobs j
         JOIN categories c ON c.id = j.category_id
         JOIN users u ON u.id = j.employer_id
         WHERE j.employer_id = ?
         ORDER BY j.created_at DESC`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({ jobs: rows.map((r) => mapJobRow(r, req.user, new Set())) });
  });

  app.get('/api/jobs/:id', (req: AuthedRequest, res) => {
    const jobId = String(req.params.id || '');
    const row = db
      .prepare(
        `SELECT j.*, c.name_ar AS category_name, u.full_name AS employer_name, u.company_name,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicants_count
         FROM jobs j
         JOIN categories c ON c.id = j.category_id
         JOIN users u ON u.id = j.employer_id
         WHERE j.id = ?`
      )
      .get(jobId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'إعلان الوظيفة غير موجود.' });
      return;
    }

    const isOwnerOrAdmin =
      req.user && (req.user.id === String(row.employer_id) || req.user.role === 'admin');
    if (row.status !== 'active' && !isOwnerOrAdmin) {
      res.status(404).json({ error: 'هذا الإعلان لم يعد متاحاً حالياً.' });
      return;
    }

    if (!isOwnerOrAdmin) {
      db.prepare('UPDATE jobs SET views_count = views_count + 1 WHERE id = ?').run(jobId);
      row.views_count = Number(row.views_count || 0) + 1;
    }

    const appliedSet = new Set<string>();
    if (req.user) {
      const appRow = db
        .prepare('SELECT id FROM applications WHERE job_id = ? AND seeker_id = ?')
        .get(jobId, req.user.id);
      if (appRow) appliedSet.add(jobId);
    }

    res.json({ job: mapJobRow(row, req.user, appliedSet) });
  });

  app.post('/api/jobs', requireAuth, requireRole('employer', 'admin'), (req: AuthedRequest, res) => {
    if (!checkRateLimit(`job-create:${req.user!.id}`, 25, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'وصلت للحد المسموح من الإعلانات خلال ساعة. يرجى المحاولة لاحقاً.' });
      return;
    }

    const title = normalizeText(req.body?.title, 120);
    const description = normalizeMultiline(req.body?.description, 2500);
    const categoryId = normalizeText(req.body?.categoryId, 60);
    const city = normalizeText(req.body?.city, 60) || 'حلب';
    const district = normalizeText(req.body?.district, 80);
    const workHours = normalizeText(req.body?.workHours, 80);
    const jobType = req.body?.jobType;
    const experienceRequired = normalizeText(req.body?.experienceRequired, 120);
    const salaryCurrency = req.body?.salaryCurrency === 'USD' ? 'USD' : 'SYP';
    const salaryNote = normalizeText(req.body?.salaryNote, 100);
    const rawContactPhone =
      typeof req.body?.contactPhone === 'string' ? req.body.contactPhone.trim() : '';
    const contactPhone = rawContactPhone ? normalizePhone(rawContactPhone) : '';
    const showPhonePublic = req.body?.showPhonePublic ? 1 : 0;

    const salMin = req.body?.salaryMin !== '' && req.body?.salaryMin !== null && req.body?.salaryMin !== undefined
      ? Math.round(Number(req.body.salaryMin))
      : null;
    const salMax = req.body?.salaryMax !== '' && req.body?.salaryMax !== null && req.body?.salaryMax !== undefined
      ? Math.round(Number(req.body.salaryMax))
      : null;

    if (title.length < 4) {
      res.status(400).json({ error: 'يرجى كتابة عنوان واضح للوظيفة (4 أحرف على الأقل).' });
      return;
    }
    if (description.length < 15) {
      res.status(400).json({ error: 'يرجى كتابة وصف واضح للعمل المطلوب (15 حرفاً على الأقل).' });
      return;
    }
    if (!district) {
      res.status(400).json({ error: 'يرجى تحديد المنطقة أو الحي داخل المدينة.' });
      return;
    }
    if (jobType !== 'daily' && jobType !== 'temporary' && jobType !== 'permanent') {
      res.status(400).json({ error: 'نوع العمل غير صحيح (دوام كامل، دوام جزئي، أو يومي).' });
      return;
    }
    if (!contactPhone) {
      res.status(400).json({ error: 'حقل رقم الواتساب إلزامي لإضافة إعلان وظيفة.' });
      return;
    }
    if (!isValidPhone(contactPhone)) {
      res.status(400).json({ error: 'يرجى إدخال رقم واتساب صحيح مع رمز الدولة (مثال: +963944123456 أو +905321234567).' });
      return;
    }
    if (salMin !== null && (!Number.isFinite(salMin) || salMin < 0)) {
      res.status(400).json({ error: 'قيمة الراتب غير صالحة.' });
      return;
    }
    if (salMax !== null && (!Number.isFinite(salMax) || salMax < 0)) {
      res.status(400).json({ error: 'الحد الأعلى للراتب غير صالح.' });
      return;
    }
    if (salMin !== null && salMax !== null && salMax < salMin) {
      res.status(400).json({ error: 'الحد الأعلى للراتب يجب أن لا يكون أقل من الحد الأدنى.' });
      return;
    }

    const catRow = db
      .prepare('SELECT id FROM categories WHERE id = ? AND is_active = 1')
      .get(categoryId);
    if (!catRow) {
      res.status(400).json({ error: 'يرجى اختيار فئة مهنة صالحة.' });
      return;
    }

    // Duplicate listing guard (within 24 hours)
    const fingerprint = buildJobFingerprint(req.user!.id, title, city, district);
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const dup = db
      .prepare(
        `SELECT id FROM jobs
         WHERE content_fingerprint = ? AND created_at >= ? AND status != 'rejected'
         LIMIT 1`
      )
      .get(fingerprint, dayAgo);
    if (dup) {
      res.status(409).json({
        error: 'يبدو أنك نشرت نفس الإعلان في نفس المنطقة خلال آخر 24 ساعة. يمكنك تعديل الإعلان السابق بدلاً من تكراره.',
      });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO jobs
        (id, employer_id, category_id, title, description, city, district,
         salary_min, salary_max, salary_currency, salary_note, work_hours, job_type,
         experience_required, contact_phone, show_phone_public, status, is_featured,
         content_fingerprint, views_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, 0, ?, ?)`
    ).run(
      id,
      req.user!.id,
      categoryId,
      title,
      description,
      city,
      district,
      salMin,
      salMax,
      salaryCurrency,
      salaryNote,
      workHours,
      jobType,
      experienceRequired,
      contactPhone,
      showPhonePublic,
      fingerprint,
      now,
      now
    );

    const created = db
      .prepare(
        `SELECT j.*, c.name_ar AS category_name, u.full_name AS employer_name, u.company_name,
                0 AS applicants_count
         FROM jobs j
         JOIN categories c ON c.id = j.category_id
         JOIN users u ON u.id = j.employer_id
         WHERE j.id = ?`
      )
      .get(id) as Record<string, unknown>;

    res.status(201).json({ job: mapJobRow(created, req.user, new Set()) });
  });

  app.put('/api/jobs/:id', requireAuth, (req: AuthedRequest, res) => {
    const jobId = String(req.params.id || '');
    const existing = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'الإعلان غير موجود.' });
      return;
    }
    if (req.user!.role !== 'admin' && req.user!.id !== String(existing.employer_id)) {
      res.status(403).json({ error: 'لا يمكنك تعديل إعلان لا يخص حسابك.' });
      return;
    }

    const title = normalizeText(req.body?.title ?? existing.title, 120);
    const description = normalizeMultiline(req.body?.description ?? existing.description, 2500);
    const categoryId = normalizeText(req.body?.categoryId ?? existing.category_id, 60);
    const city = normalizeText(req.body?.city ?? existing.city, 60) || 'حلب';
    const district = normalizeText(req.body?.district ?? existing.district, 80);
    const workHours = normalizeText(req.body?.workHours ?? existing.work_hours, 80);
    const jobType = req.body?.jobType ?? existing.job_type;
    const experienceRequired = normalizeText(
      req.body?.experienceRequired ?? existing.experience_required,
      120
    );
    const salaryCurrency = (req.body?.salaryCurrency ?? existing.salary_currency) === 'USD' ? 'USD' : 'SYP';
    const salaryNote = normalizeText(req.body?.salaryNote ?? existing.salary_note, 100);
    const contactPhone =
      req.body?.contactPhone !== undefined
        ? normalizePhone(String(req.body.contactPhone || '').trim())
        : normalizePhone(existing.contact_phone);
    const showPhonePublic =
      req.body?.showPhonePublic !== undefined
        ? req.body.showPhonePublic
          ? 1
          : 0
        : Number(existing.show_phone_public);

    const salMin =
      req.body?.salaryMin === undefined
        ? (existing.salary_min as number | null)
        : req.body.salaryMin === '' || req.body.salaryMin === null
          ? null
          : Math.round(Number(req.body.salaryMin));
    const salMax =
      req.body?.salaryMax === undefined
        ? (existing.salary_max as number | null)
        : req.body.salaryMax === '' || req.body.salaryMax === null
          ? null
          : Math.round(Number(req.body.salaryMax));

    let status = String(existing.status);
    if (typeof req.body?.status === 'string') {
      const allowedEmployerStatuses = ['active', 'closed'];
      const allowedAdminStatuses = ['pending_review', 'active', 'closed', 'rejected'];
      const allowed = req.user!.role === 'admin' ? allowedAdminStatuses : allowedEmployerStatuses;
      if (allowed.includes(req.body.status)) {
        status = req.body.status;
      }
    }

    if (title.length < 4 || description.length < 15 || !district) {
      res.status(400).json({ error: 'يرجى التأكد من اكتمال العنوان والوصف والمنطقة.' });
      return;
    }
    if (jobType !== 'daily' && jobType !== 'temporary' && jobType !== 'permanent') {
      res.status(400).json({ error: 'نوع العمل غير صحيح.' });
      return;
    }
    if (!contactPhone || !isValidPhone(contactPhone)) {
      res.status(400).json({ error: 'يرجى إدخال رقم واتساب صحيح مع رمز الدولة.' });
      return;
    }
    if (salMin !== null && salMax !== null && salMax < salMin) {
      res.status(400).json({ error: 'الحد الأعلى للراتب أقل من الحد الأدنى.' });
      return;
    }

    const catRow = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
    if (!catRow) {
      res.status(400).json({ error: 'الفئة المختارة غير صالحة.' });
      return;
    }

    const fingerprint = buildJobFingerprint(String(existing.employer_id), title, city, district);
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE jobs
       SET category_id = ?, title = ?, description = ?, city = ?, district = ?,
           salary_min = ?, salary_max = ?, salary_currency = ?, salary_note = ?,
           work_hours = ?, job_type = ?, experience_required = ?, contact_phone = ?,
           show_phone_public = ?, status = ?, content_fingerprint = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      categoryId,
      title,
      description,
      city,
      district,
      salMin,
      salMax,
      salaryCurrency,
      salaryNote,
      workHours,
      jobType,
      experienceRequired,
      contactPhone,
      showPhonePublic,
      status,
      fingerprint,
      now,
      jobId
    );

    const updated = db
      .prepare(
        `SELECT j.*, c.name_ar AS category_name, u.full_name AS employer_name, u.company_name,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicants_count
         FROM jobs j
         JOIN categories c ON c.id = j.category_id
         JOIN users u ON u.id = j.employer_id
         WHERE j.id = ?`
      )
      .get(jobId) as Record<string, unknown>;

    res.json({ job: mapJobRow(updated, req.user, new Set()) });
  });

  app.patch('/api/jobs/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const jobId = String(req.params.id || '');
    const status = req.body?.status;
    const existing = db.prepare('SELECT employer_id, status FROM jobs WHERE id = ?').get(jobId) as
      | { employer_id: string; status: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'الإعلان غير موجود.' });
      return;
    }
    const isAdmin = req.user!.role === 'admin';
    if (!isAdmin && existing.employer_id !== req.user!.id) {
      res.status(403).json({ error: 'ليست لديك صلاحية تعديل حالة هذا الإعلان.' });
      return;
    }
    const allowed = isAdmin
      ? ['pending_review', 'active', 'closed', 'rejected']
      : ['active', 'closed'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'الحالة المطلوبة غير مسموحة.' });
      return;
    }
    db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?').run(
      status,
      new Date().toISOString(),
      jobId
    );
    res.json({ ok: true, status });
  });

  app.delete('/api/jobs/:id', requireAuth, (req: AuthedRequest, res) => {
    const jobId = String(req.params.id || '');
    const existing = db.prepare('SELECT employer_id FROM jobs WHERE id = ?').get(jobId) as
      | { employer_id: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'الإعلان غير موجود.' });
      return;
    }
    if (req.user!.role !== 'admin' && existing.employer_id !== req.user!.id) {
      res.status(403).json({ error: 'لا يمكنك حذف إعلان لا يخص حسابك.' });
      return;
    }
    db.prepare('DELETE FROM jobs WHERE id = ?').run(jobId);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // APPLICATIONS (ALWAYS FREE FOR JOB SEEKERS)
  // ---------------------------------------------------------------------------

  app.post('/api/jobs/:id/apply', requireAuth, requireRole('seeker'), (req: AuthedRequest, res) => {
    const jobId = String(req.params.id || '');
    const job = db.prepare('SELECT id, status, employer_id FROM jobs WHERE id = ?').get(jobId) as
      | { id: string; status: string; employer_id: string }
      | undefined;
    if (!job || job.status !== 'active') {
      res.status(404).json({ error: 'هذه الوظيفة مغلقة أو غير متاحة للتقديم حالياً.' });
      return;
    }

    const coverNote = normalizeMultiline(req.body?.coverNote, 1000);
    const sharePhone = req.body?.sharePhone === false ? 0 : 1;

    const existing = db
      .prepare('SELECT id FROM applications WHERE job_id = ? AND seeker_id = ?')
      .get(jobId, req.user!.id);
    if (existing) {
      res.status(409).json({ error: 'لقد تقدمت على هذه الوظيفة مسبقاً.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO applications (id, job_id, seeker_id, cover_note, share_phone, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'submitted', ?)`
    ).run(id, jobId, req.user!.id, coverNote, sharePhone, now);

    res.status(201).json({
      application: {
        id,
        jobId,
        seekerId: req.user!.id,
        coverNote,
        sharePhone: Boolean(sharePhone),
        status: 'submitted',
        createdAt: now,
      },
    });
  });

  app.get('/api/applications/mine', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT a.id, a.job_id, a.cover_note, a.share_phone, a.status, a.created_at,
                j.title AS job_title, j.city AS job_city, j.district AS job_district,
                j.status AS job_status, j.contact_phone AS employer_phone,
                u.company_name, u.full_name AS employer_name
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN users u ON u.id = j.employer_id
         WHERE a.seeker_id = ?
         ORDER BY a.created_at DESC`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      applications: rows.map((r) => ({
        id: String(r.id),
        jobId: String(r.job_id),
        jobTitle: String(r.job_title),
        jobCity: String(r.job_city),
        jobDistrict: String(r.job_district || ''),
        jobStatus: String(r.job_status),
        employerName: String(r.company_name || r.employer_name || ''),
        employerPhone: String(r.employer_phone || ''),
        coverNote: String(r.cover_note || ''),
        sharePhone: Boolean(r.share_phone),
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.get('/api/jobs/:id/applications', requireAuth, (req: AuthedRequest, res) => {
    const jobId = String(req.params.id || '');
    const job = db.prepare('SELECT id, employer_id FROM jobs WHERE id = ?').get(jobId) as
      | { id: string; employer_id: string }
      | undefined;
    if (!job) {
      res.status(404).json({ error: 'الإعلان غير موجود.' });
      return;
    }
    if (req.user!.role !== 'admin' && req.user!.id !== job.employer_id) {
      res.status(403).json({ error: 'ليست لديك صلاحية الاطلاع على المتقدمين لهذه الوظيفة.' });
      return;
    }

    const rows = db
      .prepare(
        `SELECT a.id, a.job_id, a.seeker_id, a.cover_note, a.share_phone, a.status, a.created_at,
                u.full_name, u.phone, u.city, u.district, u.profession, u.experience_years,
                u.bio, u.avatar_url, u.cv_url, u.cv_filename, u.share_phone_consent
         FROM applications a
         JOIN users u ON u.id = a.seeker_id
         WHERE a.job_id = ?
         ORDER BY a.created_at DESC`
      )
      .all(jobId) as Array<Record<string, unknown>>;

    res.json({
      applicants: rows.map((r) => {
        const consented = Boolean(r.share_phone) || Boolean(r.share_phone_consent) || req.user!.role === 'admin';
        return {
          id: String(r.id),
          jobId: String(r.job_id),
          seekerId: String(r.seeker_id),
          fullName: String(r.full_name),
          phone: consented ? String(r.phone) : '',
          phoneShared: consented,
          city: String(r.city),
          district: String(r.district || ''),
          profession: String(r.profession || ''),
          experienceYears: Number(r.experience_years || 0),
          bio: String(r.bio || ''),
          avatarUrl: String(r.avatar_url || ''),
          cvUrl: String(r.cv_url || ''),
          cvFilename: String(r.cv_filename || ''),
          coverNote: String(r.cover_note || ''),
          status: String(r.status),
          createdAt: String(r.created_at),
        };
      }),
    });
  });

  app.patch('/api/applications/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const appId = String(req.params.id || '');
    const status = req.body?.status;
    if (!['submitted', 'reviewed', 'accepted', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
      return;
    }
    const row = db
      .prepare(
        `SELECT a.id, j.employer_id FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.id = ?`
      )
      .get(appId) as { id: string; employer_id: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'طلب التقديم غير موجود.' });
      return;
    }
    if (req.user!.role !== 'admin' && req.user!.id !== row.employer_id) {
      res.status(403).json({ error: 'لا تملك صلاحية تحديث حالة هذا الطلب.' });
      return;
    }
    db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(status, appId);
    res.json({ ok: true, status });
  });

  // ---------------------------------------------------------------------------
  // REPORTS (SUSPICIOUS / FAKE / DUPLICATE ADS)
  // ---------------------------------------------------------------------------

  app.post('/api/jobs/:id/report', (req: AuthedRequest, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`report:${req.user?.id || ip}`, 15, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'تم إرسال عدة بلاغات مؤخراً. يرجى المحاولة لاحقاً.' });
      return;
    }
    const jobId = String(req.params.id || '');
    const job = db.prepare('SELECT id FROM jobs WHERE id = ?').get(jobId);
    if (!job) {
      res.status(404).json({ error: 'الإعلان غير موجود.' });
      return;
    }
    const reason = req.body?.reason;
    if (!['fake', 'duplicate', 'spam', 'offensive', 'scam', 'other'].includes(reason)) {
      res.status(400).json({ error: 'يرجى اختيار سبب واضح للبلاغ.' });
      return;
    }
    const details = normalizeMultiline(req.body?.details, 800);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO reports (id, job_id, reporter_id, reason, details, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`
    ).run(id, jobId, req.user?.id || null, reason, details, now);

    res.status(201).json({ ok: true, id });
  });

  // ---------------------------------------------------------------------------
  // ADMIN PANEL ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const usersCount = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
    const jobsActive = (
      db.prepare("SELECT COUNT(*) AS c FROM jobs WHERE status = 'active'").get() as { c: number }
    ).c;
    const jobsTotal = (db.prepare('SELECT COUNT(*) AS c FROM jobs').get() as { c: number }).c;
    const applicationsCount = (
      db.prepare('SELECT COUNT(*) AS c FROM applications').get() as { c: number }
    ).c;
    const openReports = (
      db.prepare("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'").get() as { c: number }
    ).c;

    res.json({
      stats: {
        usersCount: Number(usersCount),
        jobsActive: Number(jobsActive),
        jobsTotal: Number(jobsTotal),
        applicationsCount: Number(applicationsCount),
        openReports: Number(openReports),
      },
    });
  });

  app.get('/api/admin/users', requireAuth, requireRole('admin'), (_req, res) => {
    const rows = db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users ORDER BY created_at DESC LIMIT 200`)
      .all() as unknown as AuthUser[];
    res.json({ users: rows.map(toClientUser) });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const targetId = String(req.params.id || '');
    const target = db.prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`).get(targetId) as
      | AuthUser
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'المستخدم غير موجود.' });
      return;
    }
    if (targetId === req.user!.id && req.body?.isSuspended === true) {
      res.status(400).json({ error: 'لا يمكنك إيقاف حسابك الحالي.' });
      return;
    }
    const isSuspended =
      req.body?.isSuspended !== undefined
        ? req.body.isSuspended
          ? 1
          : 0
        : target.is_suspended;
    db.prepare('UPDATE users SET is_suspended = ?, updated_at = ? WHERE id = ?').run(
      isSuspended,
      new Date().toISOString(),
      targetId
    );
    if (isSuspended) {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
    }
    const updated = db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`)
      .get(targetId) as unknown as AuthUser;
    res.json({ user: toClientUser(updated) });
  });

  app.get('/api/admin/jobs', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const statusFilter = normalizeText(req.query.status, 30);
    let rows: Array<Record<string, unknown>>;
    if (['pending_review', 'active', 'closed', 'rejected'].includes(statusFilter)) {
      rows = db
        .prepare(
          `SELECT j.*, c.name_ar AS category_name, u.full_name AS employer_name, u.company_name,
                  (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicants_count
           FROM jobs j
           JOIN categories c ON c.id = j.category_id
           JOIN users u ON u.id = j.employer_id
           WHERE j.status = ?
           ORDER BY j.created_at DESC LIMIT 200`
        )
        .all(statusFilter) as typeof rows;
    } else {
      rows = db
        .prepare(
          `SELECT j.*, c.name_ar AS category_name, u.full_name AS employer_name, u.company_name,
                  (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicants_count
           FROM jobs j
           JOIN categories c ON c.id = j.category_id
           JOIN users u ON u.id = j.employer_id
           ORDER BY j.created_at DESC LIMIT 200`
        )
        .all() as typeof rows;
    }
    res.json({ jobs: rows.map((r) => mapJobRow(r, req.user, new Set())) });
  });

  app.patch('/api/admin/jobs/:id/featured', requireAuth, requireRole('admin'), (req, res) => {
    const jobId = String(req.params.id || '');
    const isFeatured = req.body?.isFeatured ? 1 : 0;
    const result = db
      .prepare('UPDATE jobs SET is_featured = ?, updated_at = ? WHERE id = ?')
      .run(isFeatured, new Date().toISOString(), jobId);
    if (!result.changes) {
      res.status(404).json({ error: 'الإعلان غير موجود.' });
      return;
    }
    res.json({ ok: true, isFeatured: Boolean(isFeatured) });
  });

  app.get('/api/admin/reports', requireAuth, requireRole('admin'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT r.*, j.title AS job_title, j.city AS job_city, j.status AS job_status,
                u.full_name AS reporter_name
         FROM reports r
         JOIN jobs j ON j.id = r.job_id
         LEFT JOIN users u ON u.id = r.reporter_id
         ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC
         LIMIT 200`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      reports: rows.map((r) => ({
        id: String(r.id),
        jobId: String(r.job_id),
        jobTitle: String(r.job_title),
        jobCity: String(r.job_city),
        jobStatus: String(r.job_status),
        reporterName: r.reporter_name ? String(r.reporter_name) : 'زائر',
        reason: String(r.reason),
        details: String(r.details || ''),
        status: String(r.status),
        adminNote: String(r.admin_note || ''),
        createdAt: String(r.created_at),
        resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
      })),
    });
  });

  app.patch('/api/admin/reports/:id', requireAuth, requireRole('admin'), (req, res) => {
    const reportId = String(req.params.id || '');
    const status = req.body?.status;
    if (!['open', 'resolved', 'dismissed'].includes(status)) {
      res.status(400).json({ error: 'حالة البلاغ غير صالحة.' });
      return;
    }
    const adminNote = normalizeText(req.body?.adminNote, 400);
    const resolvedAt = status === 'open' ? null : new Date().toISOString();
    const result = db
      .prepare('UPDATE reports SET status = ?, admin_note = ?, resolved_at = ? WHERE id = ?')
      .run(status, adminNote, resolvedAt, reportId);
    if (!result.changes) {
      res.status(404).json({ error: 'البلاغ غير موجود.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/categories', requireAuth, requireRole('admin'), (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM categories ORDER BY sort_order ASC, name_ar ASC')
      .all() as Array<Record<string, unknown>>;
    res.json({
      categories: rows.map((r) => ({
        id: String(r.id),
        nameAr: String(r.name_ar),
        descriptionAr: String(r.description_ar || ''),
        iconKey: String(r.icon_key || 'briefcase'),
        sortOrder: Number(r.sort_order || 0),
        isActive: Boolean(r.is_active),
      })),
    });
  });

  app.post('/api/admin/categories', requireAuth, requireRole('admin'), (req, res) => {
    const nameAr = normalizeText(req.body?.nameAr, 80);
    const descriptionAr = normalizeText(req.body?.descriptionAr, 160);
    const iconKey = normalizeText(req.body?.iconKey, 30) || 'briefcase';
    if (nameAr.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال اسم القسم.' });
      return;
    }
    const id = `cat-${crypto.randomBytes(4).toString('hex')}`;
    const maxOrder = (
      db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories').get() as { m: number }
    ).m;
    try {
      db.prepare(
        `INSERT INTO categories (id, name_ar, description_ar, icon_key, sort_order, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`
      ).run(id, nameAr, descriptionAr, iconKey, Number(maxOrder) + 1, new Date().toISOString());
    } catch {
      res.status(409).json({ error: 'يوجد قسم بهذا الاسم مسبقاً.' });
      return;
    }
    res.status(201).json({
      category: {
        id,
        nameAr,
        descriptionAr,
        iconKey,
        sortOrder: Number(maxOrder) + 1,
        isActive: true,
      },
    });
  });

  app.patch('/api/admin/categories/:id', requireAuth, requireRole('admin'), (req, res) => {
    const catId = String(req.params.id || '');
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(catId) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'القسم غير موجود.' });
      return;
    }
    const nameAr = normalizeText(req.body?.nameAr ?? existing.name_ar, 80);
    const descriptionAr = normalizeText(req.body?.descriptionAr ?? existing.description_ar, 160);
    const isActive =
      req.body?.isActive !== undefined
        ? req.body.isActive
          ? 1
          : 0
        : Number(existing.is_active);
    db.prepare(
      'UPDATE categories SET name_ar = ?, description_ar = ?, is_active = ? WHERE id = ?'
    ).run(nameAr, descriptionAr, isActive, catId);
    res.json({ ok: true });
  });

  app.post('/api/admin/ads', requireAuth, requireRole('admin'), (req, res) => {
    const sponsorName = normalizeText(req.body?.sponsorName, 100);
    const titleAr = normalizeText(req.body?.titleAr, 120);
    const descriptionAr = normalizeText(req.body?.descriptionAr, 260);
    const targetCity = normalizeText(req.body?.targetCity, 60) || 'الكل';
    const rawLink = req.body?.linkUrl;
    const linkUrl = rawLink ? isSafeHttpUrl(rawLink) : '';
    if (rawLink && !linkUrl) {
      res.status(400).json({ error: 'الرابط يجب أن يبدأ بـ https:// أو http://' });
      return;
    }
    if (!sponsorName || !titleAr) {
      res.status(400).json({ error: 'يرجى إدخال اسم المعلن وعنوان الإعلان.' });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO ad_banners (id, sponsor_name, title_ar, description_ar, target_city, link_url, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(id, sponsorName, titleAr, descriptionAr, targetCity, linkUrl || '', now);
    res.status(201).json({
      ad: { id, sponsorName, titleAr, descriptionAr, targetCity, linkUrl: linkUrl || '', createdAt: now },
    });
  });

  app.delete('/api/admin/ads/:id', requireAuth, requireRole('admin'), (req, res) => {
    db.prepare('DELETE FROM ad_banners WHERE id = ?').run(String(req.params.id || ''));
    res.json({ ok: true });
  });

  // Fallback for unknown API endpoints
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'المسار المطلوب غير موجود.' });
  });

  // Error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API Error:', err.message);
    res.status(500).json({ error: 'حدث خطأ غير متوقع في الخادم. يرجى المحاولة مجدداً.' });
  });

  return app;
}
