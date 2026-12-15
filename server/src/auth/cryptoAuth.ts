try { process.loadEnvFile(); } catch (error: any) { if (error.code !== "ENOENT") throw error; }
import crypto from 'node:crypto';
import { PASSWORD_LENGTH } from '../../../shared/constants/gameModes.js';
import type { UserRole } from '../../../shared/types/index.js';

const PASSWORD_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';

const AUTH_SECRET =
  process.env.AUTH_SECRET || 'typing-world-dev-secret-change-in-production';

/**
 * Cryptographically secure 18-character password generator using rejection sampling.
 */
export function generateSecurePassword(length = PASSWORD_LENGTH): string {
  const result: string[] = [];
  const maxByte = 256 - (256 % PASSWORD_ALPHABET.length);

  while (result.length < length) {
    const bytes = crypto.randomBytes(length * 2);
    for (let i = 0; i < bytes.length && result.length < length; i++) {
      if (bytes[i] < maxByte) {
        result.push(PASSWORD_ALPHABET[bytes[i] % PASSWORD_ALPHABET.length]);
      }
    }
  }
  return result.join('');
}

/**
 * Generates an easy-to-read school account ID (e.g., TW-482910).
 */
export function generateAccountCode(prefix = 'TW'): string {
  const num = crypto.randomInt(100000, 999999);
  return `${prefix}-${num}`;
}

/**
 * Generates a unique Class ID (e.g., CLS-7K9P-2026).
 */
export function generateClassCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  const bytes = crypto.randomBytes(4);
  for (let i = 0; i < 4; i++) {
    part += chars[bytes[i] % chars.length];
  }
  const year = new Date().getFullYear();
  return `CLS-${part}-${year}`;
}

/**
 * OWASP-recommended scrypt password hashing with random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

/**
 * Constant-time password verification.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface TokenPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(userId: string, role: UserRole): string {
  const payload: TokenPayload = {
    userId,
    role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as TokenPayload;
    if (!payload.userId || !payload.role || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
