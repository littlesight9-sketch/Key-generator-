import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import {
  MAX_PASSWORD_LENGTH,
  MAX_USERNAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  MIN_USERNAME_LENGTH,
} from './config';

const scryptAsync = promisify(scryptCallback) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number }
) => Promise<Buffer>;

export const PASSWORD_ALGO = 'scrypt-v1';
const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const SCRYPT_OPTIONS = {
  N: SCRYPT_N,
  r: SCRYPT_R,
  p: SCRYPT_P,
  maxmem: SCRYPT_MAXMEM,
};

/* ------------------------------ Encoding ------------------------------ */

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function randomSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export function loginAttemptKey(
  email: string,
  ip: string,
  pepper: string
): string {
  return sha256Hex(`${email}|${ip}|${pepper}`);
}

/* ------------------------------ Passwords ----------------------------- */

export async function hashPassword(password: string): Promise<{
  passwordHash: Buffer;
  passwordSalt: Buffer;
  passwordAlgo: string;
}> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
  return {
    passwordHash: hash,
    passwordSalt: salt,
    passwordAlgo: PASSWORD_ALGO,
  };
}

export async function verifyPassword(
  password: string,
  storedHash: Buffer,
  storedSalt: Buffer,
  storedAlgo: string
): Promise<boolean> {
  if (storedAlgo !== PASSWORD_ALGO) return false;
  if (!Buffer.isBuffer(storedHash) || !Buffer.isBuffer(storedSalt)) return false;
  if (storedHash.length !== SCRYPT_KEYLEN) return false;
  const candidate = await scryptAsync(
    password,
    storedSalt,
    SCRYPT_KEYLEN,
    SCRYPT_OPTIONS
  );
  return timingSafeEqual(candidate, storedHash);
}

// Unknown emails still run scrypt, so they take about the same time as a
// wrong password for a real account.
const DUMMY_SALT = Buffer.alloc(16, 0x5a);
const dummyHashPromise = scryptAsync(
  'not-a-real-password',
  DUMMY_SALT,
  SCRYPT_KEYLEN,
  SCRYPT_OPTIONS
);

export async function dummyPasswordCheck(password: string): Promise<void> {
  const candidate = await scryptAsync(
    password,
    DUMMY_SALT,
    SCRYPT_KEYLEN,
    SCRYPT_OPTIONS
  );
  const dummy = await dummyHashPromise;
  timingSafeEqual(candidate, dummy);
}

/* ------------------------------ Validation ---------------------------- */

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (email.length < 5 || email.length > 254) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email);
}

export function validatePassword(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

/** Removes control characters and collapses whitespace. The UI always escapes text. */
export function sanitizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateUsername(raw: unknown): string | null {
  const name = sanitizeUsername(raw);
  if (name.length < MIN_USERNAME_LENGTH) {
    return `Username must be at least ${MIN_USERNAME_LENGTH} characters.`;
  }
  if (name.length > MAX_USERNAME_LENGTH) {
    return `Username must be at most ${MAX_USERNAME_LENGTH} characters.`;
  }
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) {
    return 'Username can use letters, numbers, spaces, dots, dashes and underscores.';
  }
  return null;
}

/* ------------------------------ License keys -------------------------- */

// 32 characters, so byte % 32 has no bias.
const KEY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomChars(length: number): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return out;
}

// Standard keys are one short code with letters and numbers, like R3TF.
const KEY_CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
const KEY_CODE_DIGITS = '23456789'; // no 0 or 1
const KEY_CODE_CHARS = KEY_CODE_LETTERS + KEY_CODE_DIGITS; // 32 chars

export function generateKeyString(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = randomBytes(4);
    let code = '';
    let hasLetter = false;
    let hasDigit = false;
    for (let i = 0; i < 4; i++) {
      const ch = KEY_CODE_CHARS[bytes[i] % KEY_CODE_CHARS.length];
      if (KEY_CODE_DIGITS.includes(ch)) hasDigit = true;
      else hasLetter = true;
      code += ch;
    }
    if (hasLetter && hasDigit) return code;
  }
  // Fallback that always has one letter and one digit.
  return (
    KEY_CODE_LETTERS[randomBytes(1)[0] % KEY_CODE_LETTERS.length] +
    KEY_CODE_DIGITS[randomBytes(1)[0] % KEY_CODE_DIGITS.length] +
    randomChars(2)
  );
}

export function generateHwid(prefix = 'ADM'): string {
  return `${prefix}-${randomChars(4)}-${randomChars(4)}`;
}
