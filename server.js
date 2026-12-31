// server/index.ts
import path2 from "node:path";
import { randomUUID } from "node:crypto";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

// server/config.ts
import "dotenv/config";
function readInt(value, fallback) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}
var isProduction = process.env.NODE_ENV === "production";
var config = {
  isProduction,
  port: isProduction ? readInt(process.env.PORT, 8787) : readInt(process.env.API_PORT, 8787),
  databaseUrl: (process.env.DATABASE_URL ?? "").trim(),
  appOrigins: (process.env.APP_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean),
  seedAdminEmail: (process.env.SEED_ADMIN_EMAIL ?? "").trim().toLowerCase(),
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD ?? "",
  loginPepper: (process.env.LOGIN_PEPPER ?? "").trim(),
  paytmUpiId: (process.env.PAYTM_UPI_ID ?? "").trim() || "licensepremium@paytm",
  paytmPayeeName: (process.env.PAYTM_PAYEE_NAME ?? "").trim() || "License Premium",
  trustProxy: isProduction || process.env.TRUST_PROXY === "1"
};
if (!config.databaseUrl) {
  throw new Error("DATABASE_URL is required. Copy .env.example to .env and set it.");
}
if (config.loginPepper.length < 32) {
  throw new Error("LOGIN_PEPPER must be at least 32 characters. Set it in .env.");
}
var SESSION_COOKIE = "lp_session";
var SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var MAX_SESSIONS_PER_USER = 10;
var MIN_PASSWORD_LENGTH = 8;
var MAX_PASSWORD_LENGTH = 128;
var MIN_USERNAME_LENGTH = 3;
var MAX_USERNAME_LENGTH = 24;
var MAX_LOGIN_ATTEMPTS = 5;
var LOGIN_LOCK_MS = 15 * 60 * 1e3;
var STARTING_CREDIT_CENTS = 24400;
var DEFAULT_INR_PER_100_CREDITS = 83;
var MIN_PAYMENT_INR = 10;
var MAX_PAYMENT_INR = 2e5;
var MAX_PENDING_PAYMENTS = 5;
var MAX_PAYMENT_PROOF_CHARS = 24e5;
var MAX_CUSTOM_KEYS_PER_REQUEST = 10;

// server/db.ts
import path from "node:path";
import { readFile } from "node:fs/promises";
import pg from "pg";
var { Pool } = pg;
var pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 1e4,
  connectionTimeoutMillis: 15e3
});
pool.on("error", (error) => {
  console.error("[db] Idle client error:", error.message);
});
async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => void 0);
    throw error;
  } finally {
    client.release();
  }
}
async function initSchema() {
  const schemaPath = path.join(process.cwd(), "server", "schema.sql");
  const sql = await readFile(schemaPath, "utf8");
  await pool.query(sql);
}

// server/settings.ts
var UPI_PATTERN = /^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$/;
var SETTING_KEYS = {
  upiId: "paytm_upi_id",
  payeeName: "paytm_payee_name",
  inrPer100Credits: "inr_per_100_credits"
};
function parseRate(raw) {
  const parsed = Number.parseFloat(raw ?? "");
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 1e5) {
    return DEFAULT_INR_PER_100_CREDITS;
  }
  return Math.round(parsed * 100) / 100;
}
async function ensureDefaultSettings() {
  await pool.query(
    `INSERT INTO app_settings (key, value) VALUES ($1, $2), ($3, $4), ($5, $6)
     ON CONFLICT (key) DO NOTHING`,
    [
      SETTING_KEYS.upiId,
      config.paytmUpiId,
      SETTING_KEYS.payeeName,
      config.paytmPayeeName,
      SETTING_KEYS.inrPer100Credits,
      String(DEFAULT_INR_PER_100_CREDITS)
    ]
  );
}
async function getSettings() {
  const { rows } = await pool.query(
    "SELECT key, value FROM app_settings WHERE key = ANY($1::text[])",
    [Object.values(SETTING_KEYS)]
  );
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const upiId = (map.get(SETTING_KEYS.upiId) ?? "").trim() || config.paytmUpiId;
  const payeeName = (map.get(SETTING_KEYS.payeeName) ?? "").trim() || config.paytmPayeeName;
  return {
    upiId,
    payeeName,
    inrPer100Credits: parseRate(map.get(SETTING_KEYS.inrPer100Credits))
  };
}
async function saveSettings(client, settings) {
  await client.query(
    `INSERT INTO app_settings (key, value, updated_at) VALUES
       ($1, $2, now()), ($3, $4, now()), ($5, $6, now())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_at = now()`,
    [
      SETTING_KEYS.upiId,
      settings.upiId,
      SETTING_KEYS.payeeName,
      settings.payeeName,
      SETTING_KEYS.inrPer100Credits,
      String(settings.inrPer100Credits)
    ]
  );
}

// server/crypto.ts
import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual
} from "node:crypto";
import { promisify } from "node:util";
var scryptAsync = promisify(scryptCallback);
var PASSWORD_ALGO = "scrypt-v1";
var SCRYPT_N = 32768;
var SCRYPT_R = 8;
var SCRYPT_P = 1;
var SCRYPT_KEYLEN = 64;
var SCRYPT_MAXMEM = 64 * 1024 * 1024;
var SCRYPT_OPTIONS = {
  N: SCRYPT_N,
  r: SCRYPT_R,
  p: SCRYPT_P,
  maxmem: SCRYPT_MAXMEM
};
function sha256Hex(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
function randomSessionToken() {
  return randomBytes(32).toString("hex");
}
function loginAttemptKey(email, ip, pepper) {
  return sha256Hex(`${email}|${ip}|${pepper}`);
}
async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
  return {
    passwordHash: hash,
    passwordSalt: salt,
    passwordAlgo: PASSWORD_ALGO
  };
}
async function verifyPassword(password, storedHash, storedSalt, storedAlgo) {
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
var DUMMY_SALT = Buffer.alloc(16, 90);
var dummyHashPromise = scryptAsync(
  "not-a-real-password",
  DUMMY_SALT,
  SCRYPT_KEYLEN,
  SCRYPT_OPTIONS
);
async function dummyPasswordCheck(password) {
  const candidate = await scryptAsync(
    password,
    DUMMY_SALT,
    SCRYPT_KEYLEN,
    SCRYPT_OPTIONS
  );
  const dummy = await dummyHashPromise;
  timingSafeEqual(candidate, dummy);
}
function normalizeEmail(raw) {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}
function isValidEmail(raw) {
  const email = normalizeEmail(raw);
  if (email.length < 5 || email.length > 254) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email);
}
function validatePassword(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}
function sanitizeUsername(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
}
function validateUsername(raw) {
  const name = sanitizeUsername(raw);
  if (name.length < MIN_USERNAME_LENGTH) {
    return `Username must be at least ${MIN_USERNAME_LENGTH} characters.`;
  }
  if (name.length > MAX_USERNAME_LENGTH) {
    return `Username must be at most ${MAX_USERNAME_LENGTH} characters.`;
  }
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) {
    return "Username can use letters, numbers, spaces, dots, dashes and underscores.";
  }
  return null;
}
var KEY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function randomChars(length) {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return out;
}
var KEY_CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
var KEY_CODE_DIGITS = "23456789";
var KEY_CODE_CHARS = KEY_CODE_LETTERS + KEY_CODE_DIGITS;
function generateKeyString() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = randomBytes(4);
    let code = "";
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
  return KEY_CODE_LETTERS[randomBytes(1)[0] % KEY_CODE_LETTERS.length] + KEY_CODE_DIGITS[randomBytes(1)[0] % KEY_CODE_DIGITS.length] + randomChars(2);
}
function generateHwid(prefix = "ADM") {
  return `${prefix}-${randomChars(4)}-${randomChars(4)}`;
}

// server/auth.ts
function toPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    createdAtIso: new Date(row.created_at).toISOString()
  };
}
function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}
function getSessionToken(req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return token;
}
function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: config.isProduction,
    path: "/",
    maxAge: SESSION_TTL_MS
  });
}
function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "strict",
    secure: config.isProduction,
    path: "/"
  });
}
async function createSession(userId) {
  const token = randomSessionToken();
  const tokenHash = sha256Hex(token);
  await pool.query("DELETE FROM sessions WHERE expires_at <= now()");
  await pool.query(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, now() + ($3 * interval '1 millisecond'))`,
    [userId, tokenHash, SESSION_TTL_MS]
  );
  await pool.query(
    `DELETE FROM sessions
     WHERE user_id = $1
       AND id NOT IN (
         SELECT id FROM sessions
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2
       )`,
    [userId, MAX_SESSIONS_PER_USER]
  );
  return token;
}
async function destroyCurrentSession(req, res) {
  const token = getSessionToken(req);
  if (token) {
    await pool.query("DELETE FROM sessions WHERE token_hash = $1", [
      sha256Hex(token)
    ]);
  }
  clearSessionCookie(res);
}
async function requireAuth(req, res, next) {
  try {
    const token = getSessionToken(req);
    if (!token) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, u.role, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256Hex(token)]
    );
    const row = rows[0];
    if (!row) {
      clearSessionCookie(res);
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    res.locals.user = toPublicUser(row);
    next();
  } catch (error) {
    next(error);
  }
}
function requireAdmin(_req, res, next) {
  const user = res.locals.user;
  if (!user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (user.role !== "admin") {
    res.status(403).json({ error: "Admin access is required for this action." });
    return;
  }
  next();
}
function currentUser(res) {
  return res.locals.user;
}
function clientIp(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}
async function getLoginLockMs(email, ip) {
  const key = loginAttemptKey(email, ip, config.loginPepper);
  const { rows } = await pool.query(
    "SELECT locked_until FROM login_attempts WHERE attempt_key = $1",
    [key]
  );
  const lockedUntil = rows[0]?.locked_until;
  if (!lockedUntil) return 0;
  return Math.max(0, new Date(lockedUntil).getTime() - Date.now());
}
async function recordLoginFailure(email, ip) {
  const key = loginAttemptKey(email, ip, config.loginPepper);
  return withTransaction(async (client) => {
    await client.query(
      `INSERT INTO login_attempts (attempt_key, email, fail_count, locked_until, updated_at)
       VALUES ($1, $2, 0, NULL, now())
       ON CONFLICT (attempt_key) DO NOTHING`,
      [key, email]
    );
    const { rows } = await client.query(
      `SELECT fail_count, locked_until
       FROM login_attempts
       WHERE attempt_key = $1
       FOR UPDATE`,
      [key]
    );
    const row = rows[0];
    const now = Date.now();
    const lockedUntilMs = row.locked_until ? new Date(row.locked_until).getTime() : 0;
    if (lockedUntilMs > now) {
      return {
        locked: true,
        retryAfterSec: Math.ceil((lockedUntilMs - now) / 1e3)
      };
    }
    const nextCount = row.locked_until ? 1 : row.fail_count + 1;
    if (nextCount >= MAX_LOGIN_ATTEMPTS) {
      await client.query(
        `UPDATE login_attempts
         SET fail_count = 0,
             locked_until = now() + ($2 * interval '1 millisecond'),
             updated_at = now()
         WHERE attempt_key = $1`,
        [key, LOGIN_LOCK_MS]
      );
      return { locked: true, retryAfterSec: Math.ceil(LOGIN_LOCK_MS / 1e3) };
    }
    await client.query(
      `UPDATE login_attempts
       SET fail_count = $2, locked_until = NULL, updated_at = now()
       WHERE attempt_key = $1`,
      [key, nextCount]
    );
    return { locked: false, retryAfterSec: 0 };
  });
}
async function clearLoginFailures(email, ip) {
  const key = loginAttemptKey(email, ip, config.loginPepper);
  await pool.query("DELETE FROM login_attempts WHERE attempt_key = $1", [key]);
}

// server/state.ts
var PAYMENT_SELECT = `
  p.id, p.user_id, u.username, u.email AS user_email, p.amount_paise,
  p.credit_cents, p.txn_id, p.proof_image, p.status, p.requested_at,
  p.resolved_at
`;
var KEY_SELECT = `
  k.id, k.owner_id, k.key_value AS key, k.product_id, k.product_name,
  k.validity_id, k.validity_label, k.days, k.cost_cents, k.status, k.hwid,
  k.created_at, k.activated_at
`;
var REQUEST_SELECT = `
  r.id, r.key_id, r.requested_by, r.requested_at, r.resolved_at,
  k.key_value AS key, k.product_name, k.validity_label, r.status
`;
function mapKey(row) {
  return {
    id: row.id,
    key: row.key,
    productId: row.product_id,
    productName: row.product_name,
    validityId: row.validity_id,
    validityLabel: row.validity_label,
    days: row.days,
    costCents: row.cost_cents,
    status: row.status,
    hwid: row.hwid,
    createdAtIso: new Date(row.created_at).toISOString(),
    activatedAtIso: row.activated_at ? new Date(row.activated_at).toISOString() : null
  };
}
function mapRequest(row) {
  return {
    id: row.id,
    keyId: row.key_id,
    key: row.key,
    productName: row.product_name,
    validityLabel: row.validity_label,
    status: row.status,
    requestedAtIso: new Date(row.requested_at).toISOString(),
    resolvedAtIso: row.resolved_at ? new Date(row.resolved_at).toISOString() : null
  };
}
function mapPayment(row, includeProof) {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    userEmail: row.user_email,
    amountPaise: row.amount_paise,
    creditCents: row.credit_cents,
    txnId: row.txn_id,
    proofImage: includeProof ? row.proof_image : "",
    status: row.status,
    requestedAtIso: new Date(row.requested_at).toISOString(),
    resolvedAtIso: row.resolved_at ? new Date(row.resolved_at).toISOString() : null
  };
}
async function addLog(client, userId, actorId, action, detail, amountCents) {
  await client.query(
    `INSERT INTO activity_logs (user_id, actor_id, action, detail, amount_cents)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      userId,
      actorId,
      action.slice(0, 80),
      detail.slice(0, 500),
      amountCents
    ]
  );
}
async function addLogForOwnerAndAdmin(client, ownerId, actor, action, detail, amountCents) {
  await addLog(client, ownerId, actor.id, action, detail, amountCents);
  if (actor.id !== ownerId) {
    await addLog(client, actor.id, actor.id, action, detail, amountCents);
  }
}
async function buildState(user) {
  const [settings, walletResult, keysResult, requestsResult, paymentsResult, logsResult] = await Promise.all([
    getSettings(),
    pool.query(
      "SELECT balance_cents FROM wallets WHERE user_id = $1",
      [user.id]
    ),
    pool.query(
      `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.owner_id = $1
         ORDER BY k.created_at DESC, k.id DESC
         LIMIT 1000`,
      [user.id]
    ),
    pool.query(
      `SELECT ${REQUEST_SELECT}
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         WHERE k.owner_id = $1 OR r.requested_by = $1
         ORDER BY r.requested_at DESC
         LIMIT 1000`,
      [user.id]
    ),
    pool.query(
      `SELECT ${PAYMENT_SELECT}
         FROM payment_requests p
         JOIN users u ON u.id = p.user_id
         WHERE p.user_id = $1
         ORDER BY p.requested_at DESC, p.id DESC
         LIMIT 100`,
      [user.id]
    ),
    pool.query(
      `SELECT id, action, detail, amount_cents, created_at
         FROM activity_logs
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 200`,
      [user.id]
    )
  ]);
  const logs = logsResult.rows.map((row) => ({
    id: `log_${row.id}`,
    action: row.action,
    detail: row.detail,
    amountCents: row.amount_cents,
    timestampIso: new Date(row.created_at).toISOString()
  }));
  const state = {
    version: 1,
    username: user.username,
    balanceCents: walletResult.rows[0]?.balance_cents ?? 0,
    keys: keysResult.rows.map(mapKey),
    requests: requestsResult.rows.map(mapRequest),
    // A user never gets another user's payment proof image.
    payments: paymentsResult.rows.map((row) => mapPayment(row, false)),
    paytm: settings,
    logs
  };
  if (user.role === "admin") {
    const [allKeys, allRequests, allPayments, allUsers] = await Promise.all([
      pool.query(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         ORDER BY k.created_at DESC, k.id DESC
         LIMIT 2000`
      ),
      pool.query(
        `SELECT ${REQUEST_SELECT}
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         ORDER BY r.requested_at DESC
         LIMIT 2000`
      ),
      pool.query(
        `SELECT ${PAYMENT_SELECT}
         FROM payment_requests p
         JOIN users u ON u.id = p.user_id
         ORDER BY p.requested_at DESC, p.id DESC
         LIMIT 500`
      ),
      pool.query(
        `SELECT id, username, email, role, created_at
         FROM users
         ORDER BY created_at ASC`
      )
    ]);
    const users = allUsers.rows.map((row) => ({
      id: row.id,
      username: row.username,
      email: row.email,
      role: row.role,
      createdAtIso: new Date(row.created_at).toISOString()
    }));
    state.adminOverview = {
      keys: allKeys.rows.map(mapKey),
      requests: allRequests.rows.map(mapRequest),
      payments: allPayments.rows.map((row) => mapPayment(row, true)),
      users
    };
  }
  return state;
}

// src/lib/licenseEngine.ts
var PRODUCTS = [
  {
    id: "fluorite-ff-ios",
    name: "Fluorite FF IOS",
    prefix: "FLFF",
    platform: "iOS Non-JB / TrollStore",
    priceMultiplier: 150
  },
  {
    id: "fluorite-mlbb-ios",
    name: "Fluorite MLBB IOS",
    prefix: "FLML",
    platform: "iOS Non-JB / TrollStore",
    priceMultiplier: 150
  },
  {
    id: "fluorite-8bp-ios",
    name: "Fluorite 8BP IOS",
    prefix: "FL8B",
    platform: "iOS Non-JB / TrollStore",
    priceMultiplier: 140
  },
  {
    id: "cloud-codm-ios",
    name: "Cloud CODM IOS",
    prefix: "CLCD",
    platform: "iOS 16\u201318 IPA",
    priceMultiplier: 160
  },
  {
    id: "drip-android-apkmod",
    name: "Drip Android ApkMod",
    prefix: "DRIP",
    platform: "Android Non-Root / Root",
    priceMultiplier: 100
  },
  {
    id: "drip-proxy-apk",
    name: "Drip Proxy Apk",
    prefix: "DRPX",
    platform: "Android Network Proxy",
    priceMultiplier: 100
  },
  {
    id: "8ball-ios-gbd",
    name: "8ball IOS GBD",
    prefix: "8BGB",
    platform: "iOS IPA",
    priceMultiplier: 130
  },
  {
    id: "drip-aimkill-pc",
    name: "Drip Aimkill Pc",
    prefix: "DRAK",
    platform: "Windows 10 / 11 x64",
    priceMultiplier: 200
  },
  {
    id: "drip-silentaim-pc",
    name: "Drip SilentAim Pc",
    prefix: "DRSA",
    platform: "Windows 10 / 11 x64",
    priceMultiplier: 200
  },
  {
    id: "gbox-ios-signer",
    name: "Gbox IOS Signer",
    prefix: "GBOX",
    platform: "iOS Enterprise Signer",
    priceMultiplier: 120
  },
  {
    id: "easy-victory-8bp",
    name: "Easy Victory 8BP",
    prefix: "EZ8B",
    platform: "Android / Emulator",
    priceMultiplier: 120
  }
];
var VALIDITY_OPTIONS = [
  {
    id: "1d",
    daysLabel: "1 Days",
    durationCode: "1D",
    days: 1,
    baseCents: 100
  },
  {
    id: "3d",
    daysLabel: "3 Days",
    durationCode: "3D",
    days: 3,
    baseCents: 250
  },
  {
    id: "7d",
    daysLabel: "7 Days",
    durationCode: "7D",
    days: 7,
    baseCents: 500
  },
  {
    id: "14d",
    daysLabel: "14 Days",
    durationCode: "14D",
    days: 14,
    baseCents: 850
  },
  {
    id: "30d",
    daysLabel: "30 Days",
    durationCode: "30D",
    days: 30,
    baseCents: 1500
  },
  {
    id: "lifetime",
    daysLabel: "Lifetime",
    durationCode: "LT",
    days: null,
    baseCents: 4500
  }
];
var creditFormatter = new Intl.NumberFormat("en-US");
function formatCredits(amount) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${creditFormatter.format(safe)} ${Math.abs(safe) === 1 ? "credit" : "credits"}`;
}
var inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
function computeUnitPriceCents(product, validity) {
  return Math.round(validity.baseCents * product.priceMultiplier / 100);
}

// server/index.ts
var app = express();
app.disable("x-powered-by");
app.set("trust proxy", config.trustProxy ? 1 : false);
app.set("query parser", "simple");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    hsts: config.isProduction ? { maxAge: 15552e3, includeSubDomains: true } : false,
    referrerPolicy: { policy: "no-referrer" }
  })
);
var HttpError = class extends Error {
  constructor(status, message, retryAfterSec) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
};
function wrap(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
function asRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "Invalid request body.");
  }
  return value;
}
function requiredText(value, maxLength) {
  if (typeof value !== "string" || value.length > maxLength) {
    throw new HttpError(400, "Invalid request.");
  }
  return value;
}
function uuidParam(req) {
  const value = req.params.id;
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )) {
    throw new HttpError(404, "Not found.");
  }
  return value;
}
var SAFE_METHODS = /* @__PURE__ */ new Set(["GET", "HEAD", "OPTIONS"]);
function isAllowedOrigin(req, origin) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const allowedHosts = /* @__PURE__ */ new Set();
  const host = req.get("host");
  if (host) allowedHosts.add(host.trim().toLowerCase());
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0];
  if (forwardedHost) allowedHosts.add(forwardedHost.trim().toLowerCase());
  for (const raw of config.appOrigins) {
    try {
      allowedHosts.add(new URL(raw).host.toLowerCase());
    } catch {
    }
  }
  return allowedHosts.has(url.host.toLowerCase());
}
function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  if (req.get("x-csrf") !== "1") {
    res.status(403).json({ error: "Request blocked." });
    return;
  }
  if (req.get("sec-fetch-site")?.toLowerCase() === "cross-site") {
    res.status(403).json({ error: "Request blocked." });
    return;
  }
  const origin = req.get("origin");
  if (origin && !isAllowedOrigin(req, origin)) {
    res.status(403).json({ error: "Request blocked." });
    return;
  }
  next();
}
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use("/api", csrfProtection);
app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "PATCH"].includes(req.method) && !req.is("application/json")) {
    res.status(415).json({ error: "Use JSON for this request." });
    return;
  }
  next();
});
var jsonSmall = express.json({ limit: "32kb", strict: true });
var jsonLarge = express.json({ limit: "3mb", strict: true });
app.use((req, res, next) => {
  if (req.path === "/api/wallet/payments" && req.method === "POST") {
    jsonLarge(req, res, next);
    return;
  }
  jsonSmall(req, res, next);
});
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1e3,
    limit: 1200,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again later." }
  })
);
var authLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  limit: 200,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." }
});
var paymentLimiter = rateLimit({
  windowMs: 60 * 60 * 1e3,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many payment requests. Try again later." }
});
app.get(
  "/api/health",
  wrap(async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  })
);
app.post(
  "/api/auth/signup",
  authLimiter,
  wrap(async (req, res) => {
    const body = asRecord(req.body);
    const username = sanitizeUsername(requiredText(body.username, 200));
    const email = normalizeEmail(requiredText(body.email, 400));
    const password = requiredText(body.password, 500);
    const nameError = validateUsername(username);
    if (nameError) throw new HttpError(400, nameError);
    if (!isValidEmail(email)) {
      throw new HttpError(400, "Enter a valid email address.");
    }
    const passwordError = validatePassword(password);
    if (passwordError) throw new HttpError(400, passwordError);
    const credentials = await hashPassword(password);
    let userRow;
    try {
      userRow = await withTransaction(async (client) => {
        const inserted = await client.query(
          `INSERT INTO users (username, email, role, password_hash, password_salt, password_algo)
           VALUES ($1, $2, 'user', $3, $4, $5)
           RETURNING id, username, email, role, created_at`,
          [
            username,
            email,
            credentials.passwordHash,
            credentials.passwordSalt,
            credentials.passwordAlgo
          ]
        );
        const row = inserted.rows[0];
        await client.query(
          "INSERT INTO wallets (user_id, balance_cents) VALUES ($1, $2)",
          [row.id, STARTING_CREDIT_CENTS]
        );
        await addLog(
          client,
          row.id,
          row.id,
          "Reseller Wallet Funded",
          "Welcome demo credit",
          STARTING_CREDIT_CENTS
        );
        return row;
      });
    } catch (error) {
      if (error.code === "23505") {
        throw new HttpError(
          409,
          "Could not create the account with those details. Try signing in."
        );
      }
      throw error;
    }
    const token = await createSession(userRow.id);
    setSessionCookie(res, token);
    res.status(201).json({ user: toPublicUser(userRow) });
  })
);
app.post(
  "/api/auth/signin",
  authLimiter,
  wrap(async (req, res) => {
    const body = asRecord(req.body);
    const rawEmail = typeof body.email === "string" ? body.email : "";
    const password = typeof body.password === "string" ? body.password : "";
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email) || !password || password.length > MAX_PASSWORD_LENGTH) {
      throw new HttpError(401, "Invalid email or password.");
    }
    const ip = clientIp(req);
    const lockMs = await getLoginLockMs(email, ip);
    if (lockMs > 0) {
      const seconds = Math.ceil(lockMs / 1e3);
      throw new HttpError(
        429,
        `Too many failed attempts. Try again in ${seconds} seconds.`,
        seconds
      );
    }
    const { rows } = await pool.query(
      `SELECT id, username, email, role, created_at,
              password_hash, password_salt, password_algo
       FROM users
       WHERE email = $1`,
      [email]
    );
    const row = rows[0];
    const passwordIsValid = row ? await verifyPassword(
      password,
      row.password_hash,
      row.password_salt,
      row.password_algo ?? ""
    ) : (await dummyPasswordCheck(password), false);
    if (!row || !passwordIsValid) {
      const failure = await recordLoginFailure(email, ip);
      if (failure.locked) {
        throw new HttpError(
          429,
          `Too many failed attempts. Try again in ${failure.retryAfterSec} seconds.`,
          failure.retryAfterSec
        );
      }
      throw new HttpError(401, "Invalid email or password.");
    }
    await clearLoginFailures(email, ip);
    const token = await createSession(row.id);
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(row) });
  })
);
app.post(
  "/api/auth/signout",
  wrap(async (req, res) => {
    await destroyCurrentSession(req, res);
    res.json({ ok: true });
  })
);
app.get(
  "/api/auth/me",
  requireAuth,
  wrap(async (_req, res) => {
    res.json({ user: currentUser(res) });
  })
);
app.patch(
  "/api/auth/me",
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);
    const username = sanitizeUsername(requiredText(body.username, 200));
    const nameError = validateUsername(username);
    if (nameError) throw new HttpError(400, nameError);
    const { rows } = await pool.query(
      `UPDATE users
       SET username = $2, updated_at = now()
       WHERE id = $1
       RETURNING id, username, email, role, created_at`,
      [user.id, username]
    );
    if (!rows[0]) throw new HttpError(404, "Account not found.");
    res.json({ user: toPublicUser(rows[0]) });
  })
);
app.get(
  "/api/state",
  requireAuth,
  wrap(async (_req, res) => {
    res.json({ state: await buildState(currentUser(res)) });
  })
);
app.post(
  "/api/keys/generate",
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);
    const productId = typeof body.productId === "string" ? body.productId : "";
    const validityId = typeof body.validityId === "string" ? body.validityId : "";
    const quantity = body.quantity;
    const product = PRODUCTS.find((item) => item.id === productId);
    const validity = VALIDITY_OPTIONS.find((item) => item.id === validityId);
    if (!product || !validity) {
      throw new HttpError(400, "Unknown product or validity option.");
    }
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new HttpError(
        400,
        "Quantity must be a whole number from 1 to 100."
      );
    }
    const unitCents = computeUnitPriceCents(product, validity);
    const totalCents = unitCents * quantity;
    const generated = await withTransaction(async (client) => {
      const walletResult = await client.query(
        "SELECT balance_cents FROM wallets WHERE user_id = $1 FOR UPDATE",
        [user.id]
      );
      const balance = walletResult.rows[0]?.balance_cents;
      if (balance === void 0) {
        throw new HttpError(409, "Wallet not found.");
      }
      if (balance < totalCents) {
        throw new HttpError(
          409,
          `Insufficient credit (${formatCredits(
            balance
          )} available, ${formatCredits(totalCents)} required).`
        );
      }
      const now = /* @__PURE__ */ new Date();
      const records = [];
      for (let index = 0; index < quantity; index++) {
        let inserted = null;
        for (let attempt = 0; attempt < 8 && !inserted; attempt++) {
          const id = randomUUID();
          const keyValue = generateKeyString();
          const result = await client.query(
            `INSERT INTO license_keys
               (id, owner_id, key_value, product_id, product_name,
                validity_id, validity_label, days, cost_cents, status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'unused', $10)
             ON CONFLICT (key_value) DO NOTHING
             RETURNING id, key_value AS key`,
            [
              id,
              user.id,
              keyValue,
              product.id,
              product.name,
              validity.id,
              validity.daysLabel,
              validity.days,
              unitCents,
              now
            ]
          );
          if (result.rows[0]) inserted = result.rows[0];
        }
        if (!inserted) {
          throw new HttpError(500, "Could not create a unique key. Try again.");
        }
        records.push({
          id: inserted.id,
          key: inserted.key,
          productId: product.id,
          productName: product.name,
          validityId: validity.id,
          validityLabel: validity.daysLabel,
          days: validity.days,
          costCents: unitCents,
          status: "unused",
          hwid: null,
          createdAtIso: now.toISOString(),
          activatedAtIso: null
        });
      }
      await client.query(
        `UPDATE wallets
         SET balance_cents = balance_cents - $2, updated_at = now()
         WHERE user_id = $1`,
        [user.id, totalCents]
      );
      await addLog(
        client,
        user.id,
        user.id,
        `Generated ${quantity} ${quantity === 1 ? "key" : "keys"}`,
        `${product.name} \xB7 ${validity.daysLabel}`,
        -totalCents
      );
      return records;
    });
    res.status(201).json({ state: await buildState(user), generated });
  })
);
app.post(
  "/api/keys/custom",
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    if (user.role !== "super_reseller" && user.role !== "admin") {
      throw new HttpError(
        403,
        "Super reseller access is required for this action."
      );
    }
    const body = asRecord(req.body);
    const productId = typeof body.productId === "string" ? body.productId : "";
    const validityId = typeof body.validityId === "string" ? body.validityId : "";
    const rawKeys = body.keys;
    const product = PRODUCTS.find((item) => item.id === productId);
    const validity = VALIDITY_OPTIONS.find((item) => item.id === validityId);
    if (!product || !validity) {
      throw new HttpError(400, "Unknown product or validity option.");
    }
    if (!Array.isArray(rawKeys) || rawKeys.length < 1 || rawKeys.length > MAX_CUSTOM_KEYS_PER_REQUEST) {
      throw new HttpError(
        400,
        `Add 1 to ${MAX_CUSTOM_KEYS_PER_REQUEST} custom keys.`
      );
    }
    const keys = [];
    for (const raw of rawKeys) {
      if (typeof raw !== "string") {
        throw new HttpError(400, "Invalid custom key.");
      }
      const value = raw.trim().toUpperCase();
      if (!/^[A-Z0-9-]{4,64}$/.test(value)) {
        throw new HttpError(
          400,
          "Custom keys must be 4 to 64 characters. Use letters, numbers and dashes."
        );
      }
      if (keys.includes(value)) {
        throw new HttpError(400, `Duplicate key in the list: ${value}`);
      }
      keys.push(value);
    }
    const unitCents = computeUnitPriceCents(product, validity);
    const totalCents = unitCents * keys.length;
    const generated = await withTransaction(async (client) => {
      const walletResult = await client.query(
        "SELECT balance_cents FROM wallets WHERE user_id = $1 FOR UPDATE",
        [user.id]
      );
      const balance = walletResult.rows[0]?.balance_cents;
      if (balance === void 0) {
        throw new HttpError(409, "Wallet not found.");
      }
      if (balance < totalCents) {
        throw new HttpError(
          409,
          `Insufficient credit (${formatCredits(
            balance
          )} available, ${formatCredits(totalCents)} required).`
        );
      }
      const now = /* @__PURE__ */ new Date();
      const records = [];
      for (const keyValue of keys) {
        const result = await client.query(
          `INSERT INTO license_keys
             (id, owner_id, key_value, product_id, product_name,
              validity_id, validity_label, days, cost_cents, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'unused', $10)
           ON CONFLICT (key_value) DO NOTHING
           RETURNING id, key_value AS key`,
          [
            randomUUID(),
            user.id,
            keyValue,
            product.id,
            product.name,
            validity.id,
            validity.daysLabel,
            validity.days,
            unitCents,
            now
          ]
        );
        const inserted = result.rows[0];
        if (!inserted) {
          throw new HttpError(409, `This key already exists: ${keyValue}`);
        }
        records.push({
          id: inserted.id,
          key: inserted.key,
          productId: product.id,
          productName: product.name,
          validityId: validity.id,
          validityLabel: validity.daysLabel,
          days: validity.days,
          costCents: unitCents,
          status: "unused",
          hwid: null,
          createdAtIso: now.toISOString(),
          activatedAtIso: null
        });
      }
      await client.query(
        `UPDATE wallets
         SET balance_cents = balance_cents - $2, updated_at = now()
         WHERE user_id = $1`,
        [user.id, totalCents]
      );
      await addLog(
        client,
        user.id,
        user.id,
        `Generated ${keys.length} custom ${keys.length === 1 ? "key" : "keys"}`,
        `${product.name} \xB7 ${validity.daysLabel}`,
        -totalCents
      );
      return records;
    });
    res.status(201).json({ state: await buildState(user), generated });
  })
);
app.post(
  "/api/keys/verify",
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);
    const rawKey = typeof body.key === "string" ? body.key.trim().toUpperCase() : "";
    if (!rawKey || rawKey.length > 64 || !/^[A-Z0-9-]{4,64}$/.test(rawKey)) {
      res.status(404).json({
        ok: false,
        message: "No matching key found. Check the key and try again."
      });
      return;
    }
    const outcome = await withTransaction(async (client) => {
      const keyResult = await client.query(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.key_value = $1
         FOR UPDATE`,
        [rawKey]
      );
      const key = keyResult.rows[0];
      if (!key) return null;
      if (key.status === "unused") {
        let pendingResult = await client.query(
          `SELECT ${REQUEST_SELECT}
           FROM activation_requests r
           JOIN license_keys k ON k.id = r.key_id
           WHERE r.key_id = $1 AND r.status = 'pending'
           LIMIT 1`,
          [key.id]
        );
        let created = false;
        if (pendingResult.rows.length === 0) {
          const inserted = await client.query(
            `INSERT INTO activation_requests (key_id, requested_by)
             VALUES ($1, $2)
             ON CONFLICT (key_id) WHERE status = 'pending' DO NOTHING
             RETURNING id`,
            [key.id, user.id]
          );
          created = (inserted.rowCount ?? 0) > 0;
          if (created) {
            await addLog(
              client,
              key.owner_id,
              user.id,
              "Activation Requested",
              key.key,
              null
            );
          }
          pendingResult = await client.query(
            `SELECT ${REQUEST_SELECT}
             FROM activation_requests r
             JOIN license_keys k ON k.id = r.key_id
             WHERE r.key_id = $1 AND r.status = 'pending'
             LIMIT 1`,
            [key.id]
          );
        }
        return {
          key,
          request: pendingResult.rows[0] ?? null,
          created
        };
      }
      const latestResult = await client.query(
        `SELECT ${REQUEST_SELECT}
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         WHERE r.key_id = $1
         ORDER BY r.requested_at DESC
         LIMIT 1`,
        [key.id]
      );
      return {
        key,
        request: latestResult.rows[0] ?? null,
        created: false
      };
    });
    if (!outcome) {
      res.status(404).json({
        ok: false,
        message: "No matching key found. Check the key and try again."
      });
      return;
    }
    const message = outcome.key.status === "active" ? "This key is already active." : outcome.key.status === "revoked" ? "This key was revoked and cannot be activated." : outcome.created ? "Activation request sent. Waiting for admin approval." : "Activation request is already pending admin approval.";
    res.json({
      ok: outcome.key.status !== "revoked",
      message,
      key: mapKey(outcome.key),
      request: outcome.request ? mapRequest(outcome.request) : null,
      state: await buildState(user)
    });
  })
);
app.post(
  "/api/keys/:id/reset-hwid",
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const row = rows[0];
      if (!row || row.owner_id !== user.id && user.role !== "admin") {
        throw new HttpError(404, "License key not found.");
      }
      if (row.status === "revoked") {
        throw new HttpError(409, "A revoked key cannot be changed.");
      }
      if (row.status === "unused" && row.hwid === null) return;
      await client.query(
        `UPDATE license_keys
         SET status = 'unused', hwid = NULL, activated_at = NULL
         WHERE id = $1`,
        [id]
      );
      await addLogForOwnerAndAdmin(
        client,
        row.owner_id,
        user,
        "HWID Lock Reset",
        row.key,
        null
      );
    });
    res.json({ state: await buildState(user) });
  })
);
app.post(
  "/api/keys/:id/revoke",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "License key not found.");
      if (row.status === "revoked") return;
      await client.query(
        `UPDATE license_keys SET status = 'revoked' WHERE id = $1`,
        [id]
      );
      await client.query(
        `UPDATE activation_requests
         SET status = 'rejected', resolved_at = now(), resolved_by = $2
         WHERE key_id = $1 AND status = 'pending'`,
        [id, actor.id]
      );
      await addLogForOwnerAndAdmin(
        client,
        row.owner_id,
        actor,
        "Revoked License Key",
        row.key,
        null
      );
    });
    res.json({ state: await buildState(actor) });
  })
);
app.delete(
  "/api/keys/:id",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "License key not found.");
      if (row.status !== "revoked") {
        throw new HttpError(409, "Only revoked keys can be deleted.");
      }
      await addLogForOwnerAndAdmin(
        client,
        row.owner_id,
        actor,
        "Deleted Revoked License Key",
        row.key,
        null
      );
      await client.query("DELETE FROM license_keys WHERE id = $1", [id]);
    });
    res.json({ state: await buildState(actor) });
  })
);
app.post(
  "/api/admin/requests/:id/approve",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT ${REQUEST_SELECT}, k.status AS key_status, k.hwid AS key_hwid
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         WHERE r.id = $1
         FOR UPDATE OF r, k`,
        [id]
      );
      const request = rows[0];
      if (!request) {
        throw new HttpError(404, "Activation request not found.");
      }
      if (request.status !== "pending") {
        throw new HttpError(409, "This request is already resolved.");
      }
      if (request.key_status === "revoked") {
        throw new HttpError(
          409,
          "This key was revoked and cannot be activated."
        );
      }
      let hwid = request.key_hwid;
      if (request.key_status === "unused") {
        hwid = hwid ?? generateHwid("ADM");
        await client.query(
          `UPDATE license_keys
           SET status = 'active', hwid = $2, activated_at = now()
           WHERE id = $1`,
          [request.key_id, hwid]
        );
      }
      await client.query(
        `UPDATE activation_requests
         SET status = 'approved', resolved_at = now(), resolved_by = $2
         WHERE id = $1`,
        [id, actor.id]
      );
      await addLogForOwnerAndAdmin(
        client,
        request.requested_by,
        actor,
        "License Key Activated",
        `${request.key}${hwid ? ` \xB7 ${hwid}` : ""}`,
        null
      );
    });
    res.json({ state: await buildState(actor) });
  })
);
app.post(
  "/api/admin/requests/:id/reject",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT ${REQUEST_SELECT}
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         WHERE r.id = $1
         FOR UPDATE OF r, k`,
        [id]
      );
      const request = rows[0];
      if (!request) {
        throw new HttpError(404, "Activation request not found.");
      }
      if (request.status !== "pending") {
        throw new HttpError(409, "This request is already resolved.");
      }
      await client.query(
        `UPDATE activation_requests
         SET status = 'rejected', resolved_at = now(), resolved_by = $2
         WHERE id = $1`,
        [id, actor.id]
      );
      await addLogForOwnerAndAdmin(
        client,
        request.requested_by,
        actor,
        "Activation Request Declined",
        request.key,
        null
      );
    });
    res.json({ state: await buildState(actor) });
  })
);
app.post(
  "/api/admin/keys/:id/activate",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const key = rows[0];
      if (!key) throw new HttpError(404, "License key not found.");
      if (key.status === "revoked") {
        throw new HttpError(
          409,
          "This key was revoked and cannot be activated."
        );
      }
      if (key.status === "unused") {
        const hwid = key.hwid ?? generateHwid("ADM");
        await client.query(
          `UPDATE license_keys
           SET status = 'active', hwid = $2, activated_at = now()
           WHERE id = $1`,
          [id, hwid]
        );
        await client.query(
          `UPDATE activation_requests
           SET status = 'approved', resolved_at = now(), resolved_by = $2
           WHERE key_id = $1 AND status = 'pending'`,
          [id, actor.id]
        );
        await addLogForOwnerAndAdmin(
          client,
          key.owner_id,
          actor,
          "License Key Activated",
          `${key.key} \xB7 ${hwid}`,
          null
        );
      }
    });
    res.json({ state: await buildState(actor) });
  })
);
app.post(
  "/api/admin/payments/:id/approve",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT id, user_id, amount_paise, credit_cents, txn_id, status
         FROM payment_requests
         WHERE id = $1
         FOR UPDATE`,
        [id]
      );
      const payment = rows[0];
      if (!payment) {
        throw new HttpError(404, "Payment request not found.");
      }
      if (payment.status !== "pending") {
        throw new HttpError(409, "This payment request is already resolved.");
      }
      await client.query(
        `UPDATE payment_requests
         SET status = 'approved', resolved_at = now(), resolved_by = $2
         WHERE id = $1`,
        [id, actor.id]
      );
      await client.query(
        `UPDATE wallets
         SET balance_cents = balance_cents + $2, updated_at = now()
         WHERE user_id = $1`,
        [payment.user_id, payment.credit_cents]
      );
      await addLogForOwnerAndAdmin(
        client,
        payment.user_id,
        actor,
        "Payment Approved",
        `\u20B9${(payment.amount_paise / 100).toFixed(2)} \xB7 Txn ${payment.txn_id}`,
        payment.credit_cents
      );
    });
    res.json({ state: await buildState(actor) });
  })
);
app.post(
  "/api/admin/payments/:id/reject",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT user_id, amount_paise, txn_id, status
         FROM payment_requests
         WHERE id = $1
         FOR UPDATE`,
        [id]
      );
      const payment = rows[0];
      if (!payment) {
        throw new HttpError(404, "Payment request not found.");
      }
      if (payment.status !== "pending") {
        throw new HttpError(409, "This payment request is already resolved.");
      }
      await client.query(
        `UPDATE payment_requests
         SET status = 'rejected', resolved_at = now(), resolved_by = $2
         WHERE id = $1`,
        [id, actor.id]
      );
      await addLogForOwnerAndAdmin(
        client,
        payment.user_id,
        actor,
        "Payment Rejected",
        `\u20B9${(payment.amount_paise / 100).toFixed(2)} \xB7 Txn ${payment.txn_id}`,
        null
      );
    });
    res.json({ state: await buildState(actor) });
  })
);
app.post(
  "/api/admin/users/:id/role",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    const body = asRecord(req.body);
    const role = body.role;
    if (role !== "user" && role !== "super_reseller") {
      throw new HttpError(400, "Choose a valid role.");
    }
    if (id === actor.id) {
      throw new HttpError(409, "You cannot change your own role.");
    }
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id, role FROM users WHERE id = $1 FOR UPDATE",
        [id]
      );
      const target = rows[0];
      if (!target) throw new HttpError(404, "User not found.");
      if (target.role === "admin") {
        throw new HttpError(409, "An admin role cannot be changed here.");
      }
      if (target.role === role) return;
      await client.query(
        "UPDATE users SET role = $2, updated_at = now() WHERE id = $1",
        [id, role]
      );
      await addLogForOwnerAndAdmin(
        client,
        target.id,
        actor,
        "Account Role Updated",
        role === "super_reseller" ? "Role: Super Reseller" : "Role: User",
        null
      );
    });
    res.json({ state: await buildState(actor) });
  })
);
app.patch(
  "/api/admin/settings",
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const body = asRecord(req.body);
    const upiId = typeof body.upiId === "string" ? body.upiId.trim() : "";
    const payeeName = typeof body.payeeName === "string" ? body.payeeName.trim() : "";
    const rate = body.inrPer100Credits;
    if (upiId.length > 129 || !UPI_PATTERN.test(upiId)) {
      throw new HttpError(400, "Enter a valid UPI ID. Example: name@paytm.");
    }
    if (payeeName.length < 2 || payeeName.length > 60 || /[\u0000-\u001f\u007f]/.test(payeeName)) {
      throw new HttpError(400, "Payee name must have 2 to 60 characters.");
    }
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 1 || rate > 1e5) {
      throw new HttpError(
        400,
        "Credit price must be between \u20B91 and \u20B9100000 for 100 credits."
      );
    }
    await withTransaction(async (client) => {
      await saveSettings(client, {
        upiId,
        payeeName,
        inrPer100Credits: Math.round(rate * 100) / 100
      });
      await addLog(
        client,
        actor.id,
        actor.id,
        "Platform Settings Updated",
        `\u20B9${(Math.round(rate * 100) / 100).toFixed(2)} per 100 credits \xB7 ${upiId}`,
        null
      );
    });
    res.json({ state: await buildState(actor) });
  })
);
var PROOF_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
app.post(
  "/api/wallet/payments",
  requireAuth,
  paymentLimiter,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);
    const txnId = typeof body.txnId === "string" ? body.txnId.trim() : "";
    const amountInr = body.amountInr;
    const proofImage = body.proofImage;
    if (!/^[A-Za-z0-9-]{4,64}$/.test(txnId)) {
      throw new HttpError(400, "Enter a valid transaction ID.");
    }
    if (typeof amountInr !== "number" || !Number.isFinite(amountInr)) {
      throw new HttpError(400, "Enter a valid amount.");
    }
    const amountPaise = Math.round(amountInr * 100);
    if (Math.abs(amountInr * 100 - amountPaise) > 1e-6) {
      throw new HttpError(400, "Use no more than 2 decimal places.");
    }
    if (amountPaise < MIN_PAYMENT_INR * 100 || amountPaise > MAX_PAYMENT_INR * 100) {
      throw new HttpError(
        400,
        `Amount must be between \u20B9${MIN_PAYMENT_INR} and \u20B9${MAX_PAYMENT_INR}.`
      );
    }
    if (typeof proofImage !== "string" || proofImage.length > MAX_PAYMENT_PROOF_CHARS || !PROOF_PATTERN.test(proofImage)) {
      throw new HttpError(400, "Add a PNG, JPG or WebP payment screenshot.");
    }
    const settings = await getSettings();
    const creditCents = Math.max(
      1,
      Math.round(amountPaise / settings.inrPer100Credits)
    );
    try {
      await withTransaction(async (client) => {
        const pending = await client.query(
          `SELECT count(*)::text AS count
           FROM payment_requests
           WHERE user_id = $1 AND status = 'pending'`,
          [user.id]
        );
        if (Number(pending.rows[0]?.count ?? 0) >= MAX_PENDING_PAYMENTS) {
          throw new HttpError(
            409,
            "You already have the maximum number of pending payment requests."
          );
        }
        await client.query(
          `INSERT INTO payment_requests
             (user_id, amount_paise, credit_cents, txn_id, proof_image)
           VALUES ($1, $2, $3, $4, $5)`,
          [user.id, amountPaise, creditCents, txnId, proofImage]
        );
        await addLog(
          client,
          user.id,
          user.id,
          "Payment Submitted",
          `\u20B9${(amountPaise / 100).toFixed(2)} \xB7 Txn ${txnId} \xB7 waiting for admin approval`,
          null
        );
      });
    } catch (error) {
      if (error.code === "23505") {
        throw new HttpError(409, "This transaction ID was already submitted.");
      }
      throw error;
    }
    res.status(201).json({ state: await buildState(user) });
  })
);
app.post(
  "/api/state/reset",
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    await withTransaction(async (client) => {
      await client.query(
        `DELETE FROM activation_requests
         WHERE requested_by = $1
            OR key_id IN (SELECT id FROM license_keys WHERE owner_id = $1)`,
        [user.id]
      );
      await client.query("DELETE FROM license_keys WHERE owner_id = $1", [
        user.id
      ]);
      await client.query("DELETE FROM activity_logs WHERE user_id = $1", [
        user.id
      ]);
      await client.query("DELETE FROM payment_requests WHERE user_id = $1", [
        user.id
      ]);
      await client.query(
        `UPDATE wallets
         SET balance_cents = 0, updated_at = now()
         WHERE user_id = $1`,
        [user.id]
      );
    });
    res.json({ state: await buildState(user) });
  })
);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found." });
});
if (config.isProduction) {
  const distDir = path2.join(process.cwd(), "dist");
  app.use(express.static(distDir, { index: false, maxAge: "1h" }));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) {
      next();
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(path2.join(distDir, "index.html"), (error) => {
      if (error) next(error);
    });
  });
}
app.use(
  (error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof HttpError) {
      if (error.retryAfterSec) {
        res.setHeader("Retry-After", String(error.retryAfterSec));
      }
      res.status(error.status).json({ error: error.message });
      return;
    }
    const type = error?.type;
    if (type === "entity.too.large") {
      res.status(413).json({ error: "Request body is too large." });
      return;
    }
    if (type === "entity.parse.failed" || error instanceof SyntaxError) {
      res.status(400).json({ error: "Invalid JSON body." });
      return;
    }
    if (error?.code === "22P02") {
      res.status(400).json({ error: "Invalid request." });
      return;
    }
    console.error(
      "[api] Unhandled error:",
      error instanceof Error ? error.message : "unknown error"
    );
    res.status(500).json({ error: "Server error." });
  }
);
async function seedAdmin() {
  const email = normalizeEmail(config.seedAdminEmail);
  const password = config.seedAdminPassword;
  if (!isValidEmail(email) || validatePassword(password)) {
    console.warn(
      "[api] Admin seed skipped: set SEED_ADMIN_EMAIL and a strong SEED_ADMIN_PASSWORD."
    );
    return;
  }
  const existing = await pool.query(
    "SELECT id FROM users WHERE email = $1",
    [email]
  );
  if ((existing.rowCount ?? 0) > 0) return;
  const credentials = await hashPassword(password);
  try {
    await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO users (username, email, role, password_hash, password_salt, password_algo)
         VALUES ($1, $2, 'admin', $3, $4, $5)
         ON CONFLICT (email) DO NOTHING
         RETURNING id`,
        [
          "Admin",
          email,
          credentials.passwordHash,
          credentials.passwordSalt,
          PASSWORD_ALGO
        ]
      );
      const row = inserted.rows[0];
      if (!row) return;
      await client.query(
        `INSERT INTO wallets (user_id, balance_cents)
         VALUES ($1, $2)
         ON CONFLICT (user_id) DO NOTHING`,
        [row.id, STARTING_CREDIT_CENTS]
      );
      await addLog(
        client,
        row.id,
        row.id,
        "Reseller Wallet Funded",
        "Admin demo credit",
        STARTING_CREDIT_CENTS
      );
    });
    console.log(`[api] Admin account is ready: ${email}`);
  } catch (error) {
    if (error.code === "23505") return;
    throw error;
  }
}
async function main() {
  await initSchema();
  await ensureDefaultSettings();
  await seedAdmin();
  const server = app.listen(config.port, "0.0.0.0", () => {
    console.log(
      `[api] Server listening on port ${config.port} (${config.isProduction ? "production" : "development"})`
    );
  });
  const shutdown = () => {
    server.close(() => {
      void pool.end().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 1e4).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
main().catch((error) => {
  console.error(
    "[api] Failed to start:",
    error instanceof Error ? error.message : "unknown error"
  );
  process.exit(1);
});
