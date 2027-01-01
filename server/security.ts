import crypto from 'node:crypto';
import path from 'node:path';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  return { token, tokenHash };
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function normalizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function normalizeMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

/**
 * Normalizes Syrian and international phone numbers (digits + optional leading +).
 * Converts Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) to ASCII digits.
 */
export function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  let converted = '';
  for (const ch of raw.trim()) {
    const aIdx = arabicDigits.indexOf(ch);
    if (aIdx >= 0) {
      converted += String(aIdx);
      continue;
    }
    const pIdx = persianDigits.indexOf(ch);
    if (pIdx >= 0) {
      converted += String(pIdx);
      continue;
    }
    converted += ch;
  }
  const hasPlus = converted.startsWith('+');
  let digits = converted.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00') && digits.length > 8) {
    digits = digits.slice(2);
    if (digits.startsWith('9630') && digits.length === 13) digits = `963${digits.slice(4)}`;
    if (digits.startsWith('900') && digits.length === 13) digits = `90${digits.slice(3)}`;
    return `+${digits}`;
  }
  if (digits.startsWith('963')) {
    const rest = digits.slice(3).replace(/^0+/, '');
    return `+963${rest}`;
  }
  if (digits.startsWith('90') && digits.length >= 12) {
    const rest = digits.slice(2).replace(/^0+/, '');
    return `+90${rest}`;
  }
  if (digits.startsWith('09') && digits.length === 10) return `+963${digits.slice(1)}`;
  if (hasPlus) return `+${digits}`;
  return digits;
}

export function isValidPhone(phone: string): boolean {
  return /^\+?\d{7,15}$/.test(phone);
}

export function isValidEmail(email: string): boolean {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function isSafeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString().slice(0, 500);
  } catch {
    return null;
  }
}

export function buildJobFingerprint(
  employerId: string,
  title: string,
  city: string,
  district: string
): string {
  const canonical = `${employerId}|${title.toLowerCase().trim()}|${city.toLowerCase().trim()}|${district.toLowerCase().trim()}`;
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function safeResolveInDir(baseDir: string, unsafeFileName: string): string | null {
  if (!unsafeFileName || unsafeFileName.includes('\0')) return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(unsafeFileName)) return null;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, unsafeFileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return null;
  return resolvedTarget;
}

export function maskPhone(phone: string): string {
  if (!phone) return '';
  if (phone.length <= 5) return '•••••';
  return `${phone.slice(0, 4)} •••• ${phone.slice(-2)}`;
}

// Simple bounded in-memory rate limiter
interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) return false;
  existing.count += 1;
  return true;
}

export function parseDataUrlFile(
  dataUrl: string,
  allowedMimes: Record<string, string>,
  maxBytes: number
): { buffer: Buffer; ext: string; mime: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = allowedMimes[mime];
  if (!ext) return null;
  const base64Data = match[2];
  const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
  if (estimatedBytes <= 0 || estimatedBytes > maxBytes) return null;
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length <= 0 || buffer.length > maxBytes) return null;
  return { buffer, ext, mime };
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
