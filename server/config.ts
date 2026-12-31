import 'dotenv/config';

function readInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const isProduction = process.env.NODE_ENV === 'production';

const config = {
  isProduction,
  port: isProduction
    ? readInt(process.env.PORT, 8787)
    : readInt(process.env.API_PORT, 8787),
  databaseUrl: (process.env.DATABASE_URL ?? '').trim(),
  appOrigins: (process.env.APP_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  seedAdminEmail: (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase(),
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD ?? '',
  loginPepper: (process.env.LOGIN_PEPPER ?? '').trim(),
  paytmUpiId:
    (process.env.PAYTM_UPI_ID ?? '').trim() || 'licensepremium@paytm',
  paytmPayeeName:
    (process.env.PAYTM_PAYEE_NAME ?? '').trim() || 'License Premium',
  trustProxy: isProduction || process.env.TRUST_PROXY === '1',
};

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is required. Copy .env.example to .env and set it.');
}
if (config.loginPepper.length < 32) {
  throw new Error('LOGIN_PEPPER must be at least 32 characters. Set it in .env.');
}

export { config };

export const SESSION_COOKIE = 'lp_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_SESSIONS_PER_USER = 10;

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 24;

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

export const STARTING_CREDIT_CENTS = 24400;

// Paytm top-ups. Wallet amounts are credits. The default price is ₹83 for
// 100 credits. An admin can change it in Admin -> Settings.
export const DEFAULT_INR_PER_100_CREDITS = 83;
export const MIN_PAYMENT_INR = 10;
export const MAX_PAYMENT_INR = 200000;
export const MAX_PENDING_PAYMENTS = 5;
export const MAX_PAYMENT_PROOF_CHARS = 2_400_000;
export const MAX_CUSTOM_KEYS_PER_REQUEST = 10;
