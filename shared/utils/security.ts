import {
  DISPLAY_NAME_MAX_LEN,
  DISPLAY_NAME_MIN_LEN,
  PASSWORD_LENGTH,
} from '../constants/gameModes.js';
import type { UserRole } from '../types/index.js';

export const ROLE_LEVEL: Record<UserRole, number> = {
  PLAYER: 1,
  TEACHER: 2,
  MODERATOR: 3,
  ADMIN: 4,
  OWNER: 5,
};

export function hasRolePermission(userRole: UserRole, requiredRole: UserRole): boolean {
  return ROLE_LEVEL[userRole] >= ROLE_LEVEL[requiredRole];
}

export interface DisplayNameValidationResult {
  valid: boolean;
  sanitized: string;
  error?: string;
}

// Reject HTML tags, angle brackets, script/event payloads, and control characters
const HTML_TAG_PATTERN = /<[^>]*>|<|>|javascript:|on\w+\s*=/i;
// ASCII control characters (0x00-0x1F, 0x7F) and zero-width / bidi override chars
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\uFEFF]/;

export function validateDisplayName(raw: string): DisplayNameValidationResult {
  if (typeof raw !== 'string') {
    return { valid: false, sanitized: '', error: '表示名を入力してください。' };
  }

  const trimmed = raw.trim();

  if (trimmed.length < DISPLAY_NAME_MIN_LEN) {
    return {
      valid: false,
      sanitized: '',
      error: `表示名は${DISPLAY_NAME_MIN_LEN}文字以上で入力してください。`,
    };
  }

  if (trimmed.length > DISPLAY_NAME_MAX_LEN) {
    return {
      valid: false,
      sanitized: '',
      error: `表示名は${DISPLAY_NAME_MAX_LEN}文字以内で入力してください。`,
    };
  }

  if (CONTROL_CHAR_PATTERN.test(trimmed)) {
    return {
      valid: false,
      sanitized: '',
      error: '不正な制御文字は使用できません。',
    };
  }

  if (HTML_TAG_PATTERN.test(trimmed)) {
    return {
      valid: false,
      sanitized: '',
      error: 'HTMLタグや記号（< > など）は使用できません。',
    };
  }

  return { valid: true, sanitized: trimmed };
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeClassCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

const PASSWORD_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';

/**
 * Generates an 18-character random password using Web Crypto or Math.random fallback.
 * Server-side code uses node:crypto randomBytes with rejection sampling.
 */
export function generateClientFallbackPassword(length = PASSWORD_LENGTH): string {
  const chars: string[] = [];
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(length);
    cryptoObj.getRandomValues(buf);
    for (let i = 0; i < length; i++) {
      chars.push(PASSWORD_ALPHABET[buf[i] % PASSWORD_ALPHABET.length]);
    }
  } else {
    for (let i = 0; i < length; i++) {
      chars.push(
        PASSWORD_ALPHABET[Math.floor(Math.random() * PASSWORD_ALPHABET.length)],
      );
    }
  }
  return chars.join('');
}
