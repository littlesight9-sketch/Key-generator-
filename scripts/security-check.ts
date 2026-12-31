/**
 * Live security checks against the API and the Neon database.
 *
 * Start the dev servers first: npm run dev
 * Then run: npm run security
 *
 * The script reads SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, DATABASE_URL and
 * API_BASE from the environment / .env. It creates test accounts, then
 * deletes its test data at the end.
 */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

const API_BASE = (process.env.API_BASE ?? 'http://127.0.0.1:8787').replace(
  /\/$/,
  ''
);
const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? '';
const DATABASE_URL = (process.env.DATABASE_URL ?? '').trim();

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !DATABASE_URL) {
  console.error(
    'Missing SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD or DATABASE_URL. Check .env.'
  );
  process.exit(1);
}

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail = ''): void {
  if (condition) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string): void {
  console.log(`\n${title}`);
}

type JsonRecord = Record<string, unknown>;

interface ApiResult {
  status: number;
  headers: Headers;
  data: JsonRecord | null;
  text: string;
  setCookies: string[];
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  cookie?: string | null;
  csrf?: boolean;
  origin?: string | null;
  contentType?: string | null;
  rawBody?: string;
  secFetchSite?: string;
}

async function request(
  path: string,
  options: RequestOptions = {}
): Promise<ApiResult> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.cookie) headers.Cookie = options.cookie;
  if (method !== 'GET' && options.csrf !== false) headers['X-CSRF'] = '1';
  if (method !== 'GET') {
    headers.Origin =
      options.origin === undefined
        ? API_BASE
        : options.origin ?? 'null';
  } else if (options.origin) {
    headers.Origin = options.origin;
  }
  if (options.secFetchSite) headers['Sec-Fetch-Site'] = options.secFetchSite;

  let body: string | undefined;
  if (options.rawBody !== undefined) {
    body = options.rawBody;
    headers['Content-Type'] = options.contentType ?? 'application/json';
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
    headers['Content-Type'] = options.contentType ?? 'application/json';
  } else if (method !== 'GET') {
    body = '{}';
    headers['Content-Type'] = options.contentType ?? 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body,
    redirect: 'manual',
  });
  const text = await response.text();
  let data: JsonRecord | null = null;
  try {
    const parsed: unknown = text ? JSON.parse(text) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      data = parsed as JsonRecord;
    }
  } catch {
    data = null;
  }
  const withCookies = response.headers as Headers & {
    getSetCookie?: () => string[];
  };
  return {
    status: response.status,
    headers: response.headers,
    data,
    text,
    setCookies:
      typeof withCookies.getSetCookie === 'function'
        ? withCookies.getSetCookie()
        : [],
  };
}

function sessionFrom(result: ApiResult): string | null {
  const raw = result.setCookies.find((line) =>
    line.toLowerCase().startsWith('lp_session=')
  );
  if (!raw) return null;
  const pair = raw.split(';')[0];
  return pair.length > 'lp_session='.length ? pair : null;
}

function setCookieHeader(result: ApiResult): string {
  return result.setCookies.find((line) =>
    line.toLowerCase().startsWith('lp_session=')
  ) ?? '';
}

function stateOf(result: ApiResult): JsonRecord {
  const state = result.data?.state;
  return state && typeof state === 'object' && !Array.isArray(state)
    ? (state as JsonRecord)
    : {};
}

function listOf(state: JsonRecord, key: string): JsonRecord[] {
  const value = state[key];
  return Array.isArray(value) ? (value as JsonRecord[]) : [];
}

/** Admin responses carry all keys and requests under adminOverview. */
function adminListOf(result: ApiResult, key: string): JsonRecord[] {
  const overview = stateOf(result).adminOverview;
  return overview && typeof overview === 'object' && !Array.isArray(overview)
    ? listOf(overview as JsonRecord, key)
    : [];
}

function messageOf(result: ApiResult): string {
  return typeof result.data?.error === 'string'
    ? result.data.error
    : typeof result.data?.message === 'string'
    ? result.data.message
    : '';
}

/* ------------------------------ Test data ------------------------------ */

const runId = `${Date.now().toString(36)}${randomBytes(2).toString('hex')}`;
const emails: string[] = [];
const keyValues: string[] = [];
let originalSettingsForCleanup: {
  upiId: string;
  payeeName: string;
  inrPer100Credits: number;
} | null = null;

function testEmail(label: string): string {
  const email = `sec-test-${runId}-${label}@example.test`;
  emails.push(email);
  return email;
}

const db = new pg.Pool({
  connectionString: DATABASE_URL,
  max: 2,
  idleTimeoutMillis: 5000,
});

async function cleanup(): Promise<void> {
  try {
    if (originalSettingsForCleanup) {
      await db.query(
        `INSERT INTO app_settings (key, value, updated_at) VALUES
           ('paytm_upi_id', $1, now()), ('paytm_payee_name', $2, now()),
           ('inr_per_100_credits', $3, now())
         ON CONFLICT (key) DO UPDATE
           SET value = EXCLUDED.value, updated_at = now()`,
        [
          originalSettingsForCleanup.upiId,
          originalSettingsForCleanup.payeeName,
          String(originalSettingsForCleanup.inrPer100Credits),
        ]
      );
    }
    if (keyValues.length > 0) {
      await db.query(
        `DELETE FROM activity_logs
         WHERE EXISTS (
           SELECT 1 FROM unnest($1::text[]) AS k
           WHERE activity_logs.detail LIKE '%' || k || '%'
         )`,
        [keyValues]
      );
    }
    if (emails.length > 0) {
      await db.query('DELETE FROM login_attempts WHERE email = ANY($1::text[])', [
        emails,
      ]);
      await db.query('DELETE FROM users WHERE email = ANY($1::text[])', [
        emails,
      ]);
    }
  } catch (error) {
    console.error(
      '\nCleanup warning:',
      error instanceof Error ? error.message : 'unknown error'
    );
  } finally {
    await db.end().catch(() => undefined);
  }
}

/* ------------------------------ Test cases ----------------------------- */

async function runChecks(): Promise<void> {
  let aliceCookie = '';
  let aliceEmail = '';
  let carolCookie = '';
  let adminCookie = '';
  const alicePassword = 'Str0ngPass1';

  section('Server, headers and request guards');

  const health = await request('/api/health');
  check(
    'Health endpoint is up and reaches the database',
    health.status === 200 && health.data?.ok === true
  );
  check('X-Powered-By is hidden', !health.headers.has('x-powered-by'));
  check(
    'Nosniff header is set',
    health.headers.get('x-content-type-options') === 'nosniff'
  );
  check(
    'Clickjacking is blocked',
    (health.headers.get('content-security-policy') ?? '').includes(
      "frame-ancestors 'none'"
    )
  );
  check(
    'CSP does not allow inline or third-party scripts',
    (health.headers.get('content-security-policy') ?? '').includes(
      "script-src 'self'"
    )
  );
  check(
    'API responses are not cached',
    (health.headers.get('cache-control') ?? '').includes('no-store')
  );

  const noCsrf = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: 'WrongPass123' },
    csrf: false,
  });
  check('State change without the CSRF header is blocked', noCsrf.status === 403);

  const badOrigin = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: 'WrongPass123' },
    origin: 'https://evil.example',
  });
  check('State change from a foreign origin is blocked', badOrigin.status === 403);

  const crossSite = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: 'WrongPass123' },
    secFetchSite: 'cross-site',
  });
  check('Cross-site fetch metadata is blocked', crossSite.status === 403);

  const wrongType = await request('/api/auth/signin', {
    method: 'POST',
    rawBody: JSON.stringify({ email: ADMIN_EMAIL, password: 'WrongPass123' }),
    contentType: 'text/plain',
  });
  check('Non-JSON body is rejected', wrongType.status === 415);

  const arrayBody = await request('/api/auth/signup', {
    method: 'POST',
    body: [],
  });
  check('JSON array body is rejected', arrayBody.status === 400);

  const badJson = await request('/api/auth/signup', {
    method: 'POST',
    rawBody: '{"username":',
    contentType: 'application/json',
  });
  check('Broken JSON is rejected', badJson.status === 400);

  const hugeBody = await request('/api/auth/signup', {
    method: 'POST',
    rawBody: JSON.stringify({ username: 'a'.repeat(40_000) }),
    contentType: 'application/json',
  });
  check('Oversized body is rejected', hugeBody.status === 413);

  section('Sign-up validation and password storage');

  const weakPassword = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: 'Weak User',
      email: testEmail('weak'),
      password: 'short1',
    },
  });
  check('Sign up rejects a weak password', weakPassword.status === 400);

  const noNumber = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: 'No Number',
      email: testEmail('nonumber'),
      password: 'OnlyLetters',
    },
  });
  check('Sign up rejects a password without a number', noNumber.status === 400);

  const badEmail = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: 'Bad Email',
      email: 'not-an-email',
      password: alicePassword,
    },
  });
  check('Sign up rejects a bad email', badEmail.status === 400);

  const xssName = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: '<img src=x onerror=alert(1)>',
      email: testEmail('xss'),
      password: alicePassword,
    },
  });
  check('Sign up rejects a markup username', xssName.status === 400);

  const sqlName = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: "Robert'); DROP TABLE users;--",
      email: testEmail('sqli'),
      password: alicePassword,
    },
  });
  check('Sign up rejects a SQL-style username', sqlName.status === 400);

  aliceEmail = testEmail('alice');
  const aliceSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: 'Alice Tester',
      email: aliceEmail,
      password: alicePassword,
      role: 'admin',
    },
  });
  aliceCookie = sessionFrom(aliceSignup) ?? '';
  const aliceUser = (aliceSignup.data?.user ?? {}) as JsonRecord;
  check('Valid sign up creates an account', aliceSignup.status === 201);
  check(
    'A role sent by the client is ignored',
    aliceUser.role === 'user'
  );
  check(
    'Sign up response has no password fields',
    !aliceSignup.text.toLowerCase().includes('password')
  );
  check(
    'Session cookie is HttpOnly, SameSite=Strict and persistent',
    /HttpOnly/i.test(setCookieHeader(aliceSignup)) &&
      /SameSite=Strict/i.test(setCookieHeader(aliceSignup)) &&
      /Max-Age=604800/i.test(setCookieHeader(aliceSignup))
  );

  const aliceDb = await db.query<{
    role: string;
    password_hash: Buffer;
    password_salt: Buffer;
    password_algo: string;
    hash_hex: string;
  }>(
    `SELECT role, password_hash, password_salt, password_algo,
            encode(password_hash, 'hex') AS hash_hex
     FROM users WHERE email = $1`,
    [aliceEmail]
  );
  const stored = aliceDb.rows[0];
  check(
    'Password is stored as a salted 64-byte scrypt hash',
    stored?.password_algo === 'scrypt-v1' &&
      stored.password_hash.length === 64 &&
      stored.password_salt.length === 16
  );
  check(
    'Database does not contain the plain-text password',
    Boolean(stored) &&
      stored.hash_hex !== alicePassword &&
      stored.hash_hex !== Buffer.from(alicePassword).toString('hex')
  );
  check('New account role is user in the database', stored?.role === 'user');

  const duplicate = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: 'Alice Copy',
      email: aliceEmail.toUpperCase(),
      password: alicePassword,
    },
  });
  check('Duplicate email is blocked regardless of case', duplicate.status === 409);

  section('Sessions and access control');

  const noCookie = await request('/api/state');
  check('State requires a session', noCookie.status === 401);

  const forged = await request('/api/auth/me', {
    cookie: `lp_session=${'f'.repeat(64)}`,
  });
  check('Forged session token is rejected', forged.status === 401);

  const aliceMe = await request('/api/auth/me', { cookie: aliceCookie });
  check(
    'Real session token loads the signed-in user',
    aliceMe.status === 200 &&
      (aliceMe.data?.user as JsonRecord | undefined)?.email === aliceEmail
  );

  const carolEmail = testEmail('carol');
  const carolSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      username: 'Carol Tester',
      email: carolEmail,
      password: 'CarolPass123',
    },
  });
  carolCookie = sessionFrom(carolSignup) ?? '';
  check('Second user can sign up', carolSignup.status === 201);

  const bobEmail = testEmail('bob');
  const bobSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: { username: 'Bob Tester', email: bobEmail, password: 'BobPass1234' },
  });
  const bobCookie = sessionFrom(bobSignup) ?? '';
  check('Third user can sign up', bobSignup.status === 201);
  await request('/api/auth/signout', {
    method: 'POST',
    cookie: bobCookie,
    body: {},
  });

  section('Login errors and lockout');

  const ghostEmail = testEmail('ghost');
  const wrongBob = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: bobEmail, password: 'WrongPass1' },
  });
  const unknownEmail = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: ghostEmail, password: 'WrongPass1' },
  });
  check('Wrong password is rejected', wrongBob.status === 401);
  check('Unknown email is rejected', unknownEmail.status === 401);
  check(
    'Wrong password and unknown email give the same message',
    messageOf(wrongBob) === messageOf(unknownEmail) &&
      messageOf(wrongBob) === 'Invalid email or password.'
  );

  for (let attempt = 0; attempt < 3; attempt++) {
    const failedLogin = await request('/api/auth/signin', {
      method: 'POST',
      body: { email: bobEmail, password: `WrongPass${attempt + 2}` },
    });
    check(`Failed login ${attempt + 2} is rejected`, failedLogin.status === 401);
  }
  const fifthFailure = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: bobEmail, password: 'WrongPass9' },
  });
  check(
    'Fifth failed login locks the account',
    fifthFailure.status === 429 && /Too many/i.test(messageOf(fifthFailure))
  );
  const lockedCorrect = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: bobEmail, password: 'BobPass1234' },
  });
  check(
    'Lockout blocks even the correct password',
    lockedCorrect.status === 429 &&
      Boolean(lockedCorrect.headers.get('retry-after'))
  );

  const injectionLogin = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: "x' OR '1'='1@example.test", password: 'WrongPass1' },
  });
  check(
    'SQL injection in the email field cannot sign in',
    injectionLogin.status === 401 && !sessionFrom(injectionLogin)
  );

  section('Key generation and pricing');

  const aliceState0 = await request('/api/state', { cookie: aliceCookie });
  const state0 = stateOf(aliceState0);
  check(
    'New account starts with demo credit and no keys',
    state0.balanceCents === 24400 && listOf(state0, 'keys').length === 0
  );
  check(
    'Regular user state does not include admin data',
    state0.adminOverview === undefined &&
      !aliceState0.text.includes('adminOverview')
  );

  const generate = await request('/api/keys/generate', {
    method: 'POST',
    cookie: aliceCookie,
    body: {
      productId: 'drip-android-apkmod',
      validityId: '1d',
      quantity: 1,
      costCents: 0,
      unitPriceCents: 0,
      balanceCents: 999999,
    },
  });
  const generated = Array.isArray(generate.data?.generated)
    ? (generate.data?.generated as JsonRecord[])
    : [];
  const key1 = (generated[0] ?? {}) as JsonRecord;
  const key1Id = typeof key1.id === 'string' ? key1.id : '';
  const key1Value = typeof key1.key === 'string' ? key1.key : '';
  if (key1Value) keyValues.push(key1Value);

  check('Key generation succeeds', generate.status === 201 && generated.length === 1);
  check(
    'Server uses its own price table, not client prices',
    key1.costCents === 100 && stateOf(generate).balanceCents === 24300
  );
  check(
    'Generated key is a short code with letters and numbers',
    /^(?=.*[A-Z])(?=.*[0-9])[A-Z0-9]{4}$/.test(key1Value)
  );
  check(
    'Generated key has no owner or password fields in the response',
    !('owner_id' in key1) && !('ownerId' in key1) && !generate.text.includes('password')
  );

  for (const [label, body] of [
    ['zero quantity', { productId: 'drip-android-apkmod', validityId: '1d', quantity: 0 }],
    ['quantity over 100', { productId: 'drip-android-apkmod', validityId: '1d', quantity: 101 }],
    ['fractional quantity', { productId: 'drip-android-apkmod', validityId: '1d', quantity: 1.5 }],
    ['string quantity', { productId: 'drip-android-apkmod', validityId: '1d', quantity: '1' }],
    ['unknown product', { productId: 'not-a-product', validityId: '1d', quantity: 1 }],
    ['unknown validity', { productId: 'drip-android-apkmod', validityId: 'forever', quantity: 1 }],
  ] as [string, unknown][]) {
    const invalidGenerate = await request('/api/keys/generate', {
      method: 'POST',
      cookie: aliceCookie,
      body,
    });
    check(`Key generation rejects ${label}`, invalidGenerate.status === 400);
  }

  const carolState0 = await request('/api/state', { cookie: carolCookie });
  check(
    "Another user's state does not list Alice's key",
    listOf(stateOf(carolState0), 'keys').length === 0
  );

  section('Ownership, verification and activation');

  const carolVerify = await request('/api/keys/verify', {
    method: 'POST',
    cookie: carolCookie,
    body: { key: key1Value },
  });
  const request1 = (carolVerify.data?.request ?? {}) as JsonRecord;
  const request1Id = typeof request1.id === 'string' ? request1.id : '';
  check(
    'Another signed-in user can request activation for a known key',
    carolVerify.status === 200 &&
      request1.status === 'pending' &&
      carolVerify.data?.ok === true
  );
  check(
    'The key lookup does not expose owner data',
    !carolVerify.text.includes('owner_id') && !carolVerify.text.includes('password')
  );

  const aliceVerify = await request('/api/keys/verify', {
    method: 'POST',
    cookie: aliceCookie,
    body: { key: key1Value.toLowerCase() },
  });
  const alicePending = listOf(stateOf(aliceVerify), 'requests').filter(
    (item) => item.keyId === key1Id && item.status === 'pending'
  );
  check(
    'A second submission reuses the same pending request',
    aliceVerify.status === 200 &&
      (aliceVerify.data?.request as JsonRecord | undefined)?.id === request1Id &&
      alicePending.length === 1
  );
  check(
    'Pending activation does not activate the key early',
    (aliceVerify.data?.key as JsonRecord | undefined)?.status === 'unused'
  );

  const sqliVerify = await request('/api/keys/verify', {
    method: 'POST',
    cookie: aliceCookie,
    body: { key: "' OR 1=1 --" },
  });
  check(
    'SQL-style key lookup returns no key',
    sqliVerify.status === 404 && !sqliVerify.text.includes(key1Value)
  );

  const carolReset = await request(
    `/api/keys/${encodeURIComponent(key1Id)}/reset-hwid`,
    { method: 'POST', cookie: carolCookie, body: {} }
  );
  check(
    "Non-owner cannot reset another user's HWID",
    carolReset.status === 404
  );

  const userRevoke = await request(
    `/api/keys/${encodeURIComponent(key1Id)}/revoke`,
    { method: 'POST', cookie: carolCookie, body: {} }
  );
  check('Regular user cannot revoke a key', userRevoke.status === 403);

  const userDelete = await request(
    `/api/keys/${encodeURIComponent(key1Id)}`,
    { method: 'DELETE', cookie: carolCookie }
  );
  check('Regular user cannot delete a key', userDelete.status === 403);

  const userApprove = await request(
    `/api/admin/requests/${encodeURIComponent(request1Id)}/approve`,
    { method: 'POST', cookie: aliceCookie, body: {} }
  );
  check(
    'Regular user cannot approve an activation request',
    userApprove.status === 403
  );

  const userAdminActivate = await request(
    `/api/admin/keys/${encodeURIComponent(key1Id)}/activate`,
    { method: 'POST', cookie: carolCookie, body: {} }
  );
  check(
    'Regular user cannot use the admin key activation route',
    userAdminActivate.status === 403
  );

  section('Admin access and approval flow');

  const badAdmin = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: 'WrongAdminPass1' },
  });
  check('Admin sign in rejects a wrong password', badAdmin.status === 401);

  const adminSignin = await request('/api/auth/signin', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  adminCookie = sessionFrom(adminSignin) ?? '';
  check(
    'Seeded admin can sign in',
    adminSignin.status === 200 &&
      (adminSignin.data?.user as JsonRecord | undefined)?.role === 'admin'
  );

  const adminState = await request('/api/state', { cookie: adminCookie });
  const adminOverview = (stateOf(adminState).adminOverview ?? {}) as JsonRecord;
  check(
    'Admin overview lists all keys and requests',
    listOf(adminOverview, 'keys').some((item) => item.id === key1Id) &&
      listOf(adminOverview, 'requests').some((item) => item.id === request1Id)
  );
  check(
    'Admin state has no password data',
    !adminState.text.toLowerCase().includes('password')
  );

  const approve = await request(
    `/api/admin/requests/${encodeURIComponent(request1Id)}/approve`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  const approvedKey = adminListOf(approve, 'keys').find(
    (item) => item.id === key1Id
  );
  const approvedHwid = typeof approvedKey?.hwid === 'string' ? approvedKey.hwid : '';
  check(
    'Admin approval activates the key with an ADM HWID',
    approve.status === 200 &&
      approvedKey?.status === 'active' &&
      /^ADM-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(approvedHwid) &&
      Boolean(approvedKey?.activatedAtIso)
  );
  check(
    'Approved request is no longer pending',
    adminListOf(approve, 'requests').filter(
      (item) => item.keyId === key1Id && item.status === 'pending'
    ).length === 0
  );

  const approveAgain = await request(
    `/api/admin/requests/${encodeURIComponent(request1Id)}/approve`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  check('A resolved request cannot be approved again', approveAgain.status === 409);

  const adminBadReset = await request('/api/admin/requests/not-a-uuid/approve', {
    method: 'POST',
    cookie: adminCookie,
    body: {},
  });
  check('Malformed request identifiers are rejected', adminBadReset.status === 404);

  const activeVerify = await request('/api/keys/verify', {
    method: 'POST',
    cookie: carolCookie,
    body: { key: key1Value },
  });
  const activeKey = (activeVerify.data?.key ?? {}) as JsonRecord;
  check(
    'Verify tab shows the key as active after approval',
    activeVerify.status === 200 &&
      activeVerify.data?.ok === true &&
      activeKey.status === 'active' &&
      activeKey.hwid === approvedHwid &&
      activeVerify.data?.message === 'This key is already active.'
  );
  check(
    'Verifying an active key does not open a new request',
    listOf(stateOf(activeVerify), 'requests').filter(
      (item) => item.keyId === key1Id && item.status === 'pending'
    ).length === 0
  );

  section('HWID reset, decline, reactivation, revoke and delete');

  const ownerReset = await request(
    `/api/keys/${encodeURIComponent(key1Id)}/reset-hwid`,
    { method: 'POST', cookie: aliceCookie, body: {} }
  );
  const resetKey = listOf(stateOf(ownerReset), 'keys').find(
    (item) => item.id === key1Id
  );
  check(
    'Owner can reset the HWID binding of an active key',
    ownerReset.status === 200 &&
      resetKey?.status === 'unused' &&
      resetKey?.hwid === null &&
      resetKey?.activatedAtIso === null
  );

  const verifyAgain = await request('/api/keys/verify', {
    method: 'POST',
    cookie: aliceCookie,
    body: { key: key1Value },
  });
  const request2 = (verifyAgain.data?.request ?? {}) as JsonRecord;
  const request2Id = typeof request2.id === 'string' ? request2.id : '';
  check(
    'Reset key can request activation again',
    verifyAgain.status === 200 && request2.status === 'pending' && request2Id !== request1Id
  );

  const reject = await request(
    `/api/admin/requests/${encodeURIComponent(request2Id)}/reject`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  const rejectedKey = adminListOf(reject, 'keys').find(
    (item) => item.id === key1Id
  );
  const rejectedRequest = adminListOf(reject, 'requests').find(
    (item) => item.id === request2Id
  );
  check(
    'Admin can decline a request without activating the key',
    reject.status === 200 &&
      rejectedKey?.status === 'unused' &&
      rejectedRequest?.status === 'rejected'
  );

  const verifyAfterReject = await request('/api/keys/verify', {
    method: 'POST',
    cookie: aliceCookie,
    body: { key: key1Value },
  });
  const request3 = (verifyAfterReject.data?.request ?? {}) as JsonRecord;
  const request3Id = typeof request3.id === 'string' ? request3.id : '';
  check(
    'A declined key can submit a new request',
    verifyAfterReject.status === 200 &&
      request3.status === 'pending' &&
      request3Id !== request2Id
  );

  const adminActivate = await request(
    `/api/admin/keys/${encodeURIComponent(key1Id)}/activate`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  const reactivatedKey = adminListOf(adminActivate, 'keys').find(
    (item) => item.id === key1Id
  );
  const approvedRequest3 = adminListOf(adminActivate, 'requests').find(
    (item) => item.id === request3Id
  );
  check(
    'Admin quick activate activates the key and closes its pending request',
    adminActivate.status === 200 &&
      reactivatedKey?.status === 'active' &&
      /^ADM-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(String(reactivatedKey?.hwid ?? '')) &&
      approvedRequest3?.status === 'approved'
  );

  const adminRevoke = await request(
    `/api/keys/${encodeURIComponent(key1Id)}/revoke`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  const revokedKey = adminListOf(adminRevoke, 'keys').find(
    (item) => item.id === key1Id
  );
  check(
    'Admin can revoke an active key',
    adminRevoke.status === 200 && revokedKey?.status === 'revoked'
  );

  const revokedVerify = await request('/api/keys/verify', {
    method: 'POST',
    cookie: aliceCookie,
    body: { key: key1Value },
  });
  check(
    'Verify tab shows a revoked key as revoked',
    revokedVerify.status === 200 &&
      revokedVerify.data?.ok === false &&
      (revokedVerify.data?.key as JsonRecord | undefined)?.status === 'revoked' &&
      /revoked/i.test(String(revokedVerify.data?.message ?? ''))
  );

  const resetRevoked = await request(
    `/api/keys/${encodeURIComponent(key1Id)}/reset-hwid`,
    { method: 'POST', cookie: aliceCookie, body: {} }
  );
  check('A revoked key cannot be reset', resetRevoked.status === 409);

  const generate2 = await request('/api/keys/generate', {
    method: 'POST',
    cookie: aliceCookie,
    body: { productId: 'drip-android-apkmod', validityId: '1d', quantity: 1 },
  });
  const key2List = Array.isArray(generate2.data?.generated)
    ? (generate2.data?.generated as JsonRecord[])
    : [];
  const key2 = (key2List[0] ?? {}) as JsonRecord;
  const key2Id = typeof key2.id === 'string' ? key2.id : '';
  if (typeof key2.key === 'string') keyValues.push(key2.key);
  check('A second key can be generated', generate2.status === 201 && Boolean(key2Id));

  const deleteActive = await request(
    `/api/keys/${encodeURIComponent(key2Id)}`,
    { method: 'DELETE', cookie: adminCookie }
  );
  check('Only revoked keys can be deleted', deleteActive.status === 409);

  const revoke2 = await request(
    `/api/keys/${encodeURIComponent(key2Id)}/revoke`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  check('Admin can revoke another key', revoke2.status === 200);

  const delete2 = await request(
    `/api/keys/${encodeURIComponent(key2Id)}`,
    { method: 'DELETE', cookie: adminCookie }
  );
  check('Admin can delete a revoked key', delete2.status === 200);
  check(
    'Deleted key is gone from the database',
    (await db.query('SELECT 1 FROM license_keys WHERE id = $1', [key2Id]))
      .rowCount === 0
  );

  const delete1 = await request(
    `/api/keys/${encodeURIComponent(key1Id)}`,
    { method: 'DELETE', cookie: adminCookie }
  );
  check('Admin can delete the revoked first key', delete1.status === 200);

  section('Paytm payment requests and admin approval');

  const aliceBeforePay = await request('/api/state', { cookie: aliceCookie });
  const balanceBefore = stateOf(aliceBeforePay).balanceCents;
  const payTxn = `PAY-${runId}-A`.toUpperCase();
  const proofImage =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';
  const paytmStart = (stateOf(aliceBeforePay).paytm ?? {}) as JsonRecord;
  const startRate =
    typeof paytmStart.inrPer100Credits === 'number' &&
    paytmStart.inrPer100Credits > 0
      ? paytmStart.inrPer100Credits
      : 83;
  const expectedCredits = Math.max(1, Math.round(83000 / startRate));

  const shortTxn = await request('/api/wallet/payments', {
    method: 'POST',
    cookie: aliceCookie,
    body: { txnId: 'x', amountInr: 500, proofImage },
  });
  check('Payment rejects a transaction ID that is too short', shortTxn.status === 400);

  for (const [label, body] of [
    ['amount below minimum', { txnId: `${payTxn}-MIN`, amountInr: 1, proofImage }],
    ['amount above maximum', { txnId: `${payTxn}-MAX`, amountInr: 999999, proofImage }],
    ['amount with three decimals', { txnId: `${payTxn}-DEC`, amountInr: 10.005, proofImage }],
    ['string amount', { txnId: `${payTxn}-STR`, amountInr: '500', proofImage }],
    ['missing screenshot', { txnId: `${payTxn}-NOIMG`, amountInr: 500 }],
    ['non-image screenshot', { txnId: `${payTxn}-BAD`, amountInr: 500, proofImage: 'data:text/html;base64,PHNjcmlwdD4=' }],
  ] as [string, unknown][]) {
    const invalidPayment = await request('/api/wallet/payments', {
      method: 'POST',
      cookie: aliceCookie,
      body,
    });
    check(`Payment rejects ${label}`, invalidPayment.status === 400);
  }

  const paySubmit = await request('/api/wallet/payments', {
    method: 'POST',
    cookie: aliceCookie,
    body: { txnId: payTxn, amountInr: 830, proofImage },
  });
  const payment1 = listOf(stateOf(paySubmit), 'payments').find(
    (item) => item.txnId === payTxn
  );
  const payment1Id = typeof payment1?.id === 'string' ? payment1.id : '';
  check(
    'Paytm top-up request is created as pending',
    paySubmit.status === 201 &&
      payment1?.status === 'pending' &&
      payment1Id !== ''
  );
  check(
    'Pending payment does not change the wallet balance',
    typeof balanceBefore === 'number' &&
      stateOf(paySubmit).balanceCents === balanceBefore
  );
  check(
    'User payment list hides the proof image',
    payment1?.proofImage === ''
  );
  check(
    'Payment converts INR to wallet credits at the admin price',
    payment1?.creditCents === expectedCredits &&
      payment1?.amountPaise === 83000
  );

  const duplicatePay = await request('/api/wallet/payments', {
    method: 'POST',
    cookie: aliceCookie,
    body: { txnId: payTxn.toLowerCase(), amountInr: 830, proofImage },
  });
  check('Duplicate transaction ID is blocked', duplicatePay.status === 409);

  const carolPayApprove = await request(
    `/api/admin/payments/${encodeURIComponent(payment1Id)}/approve`,
    { method: 'POST', cookie: carolCookie, body: {} }
  );
  check('Regular user cannot approve a payment', carolPayApprove.status === 403);

  const adminPayState = await request('/api/state', { cookie: adminCookie });
  const adminUsersList = listOf(
    (stateOf(adminPayState).adminOverview ?? {}) as JsonRecord,
    'users'
  );
  const aliceAccount = adminUsersList.find((u) => u.email === aliceEmail);
  const aliceId = typeof aliceAccount?.id === 'string' ? aliceAccount.id : '';
  check(
    'Admin overview lists users without password data',
    Boolean(aliceId) && !adminPayState.text.toLowerCase().includes('password')
  );
  const adminPayment1 = adminListOf(adminPayState, 'payments').find(
    (item) => item.id === payment1Id
  );
  check(
    'Admin overview lists the payment with its proof image',
    typeof adminPayment1?.proofImage === 'string' &&
      adminPayment1.proofImage.startsWith('data:image/png;base64,')
  );

  const aliceBeforeApprove = await request('/api/state', { cookie: aliceCookie });
  const aliceBalancePreApprove = stateOf(aliceBeforeApprove).balanceCents;
  const approvePay = await request(
    `/api/admin/payments/${encodeURIComponent(payment1Id)}/approve`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  const approvedPayment = adminListOf(approvePay, 'payments').find(
    (item) => item.id === payment1Id
  );
  check(
    'Admin approval marks the payment as approved',
    approvePay.status === 200 && approvedPayment?.status === 'approved'
  );
  const aliceAfterApprove = await request('/api/state', { cookie: aliceCookie });
  check(
    'Approved payment adds the converted amount to the wallet',
    typeof aliceBalancePreApprove === 'number' &&
      stateOf(aliceAfterApprove).balanceCents ===
        aliceBalancePreApprove + expectedCredits
  );
  check(
    'Approved payment appears in the wallet history',
    listOf(stateOf(aliceAfterApprove), 'payments').some(
      (item) => item.id === payment1Id && item.status === 'approved'
    )
  );

  const approvePayAgain = await request(
    `/api/admin/payments/${encodeURIComponent(payment1Id)}/approve`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  check(
    'A resolved payment cannot be approved again',
    approvePayAgain.status === 409
  );

  const rejectTxn = `${payTxn}-R`;
  const payRejectSubmit = await request('/api/wallet/payments', {
    method: 'POST',
    cookie: aliceCookie,
    body: { txnId: rejectTxn, amountInr: 1660, proofImage },
  });
  const payment2 = listOf(stateOf(payRejectSubmit), 'payments').find(
    (item) => item.txnId === rejectTxn
  );
  const payment2Id = typeof payment2?.id === 'string' ? payment2.id : '';
  const rejectPay = await request(
    `/api/admin/payments/${encodeURIComponent(payment2Id)}/reject`,
    { method: 'POST', cookie: adminCookie, body: {} }
  );
  const aliceAfterReject = await request('/api/state', { cookie: aliceCookie });
  const rejectedPayment = listOf(stateOf(aliceAfterReject), 'payments').find(
    (item) => item.id === payment2Id
  );
  check(
    'Admin can reject a payment without adding credit',
    rejectPay.status === 200 &&
      rejectedPayment?.status === 'rejected' &&
      stateOf(aliceAfterReject).balanceCents ===
        stateOf(aliceAfterApprove).balanceCents
  );

  section('Admin settings for credit price and QR');

  const originalPaytm = {
    upiId:
      typeof paytmStart.upiId === 'string'
        ? paytmStart.upiId
        : 'licensepremium@paytm',
    payeeName:
      typeof paytmStart.payeeName === 'string'
        ? paytmStart.payeeName
        : 'License Premium',
    inrPer100Credits: startRate,
  };
  originalSettingsForCleanup = originalPaytm;

  const userSettings = await request('/api/admin/settings', {
    method: 'PATCH',
    cookie: aliceCookie,
    body: { upiId: 'evil@paytm', payeeName: 'Evil', inrPer100Credits: 1 },
  });
  check('Regular user cannot change platform settings', userSettings.status === 403);

  for (const [label, body] of [
    ['a bad UPI ID', { upiId: 'no-at-sign', payeeName: 'Test Payee', inrPer100Credits: 100 }],
    ['a short payee name', { upiId: 'sec@paytm', payeeName: 'X', inrPer100Credits: 100 }],
    ['a zero credit price', { upiId: 'sec@paytm', payeeName: 'Test Payee', inrPer100Credits: 0 }],
    ['a string credit price', { upiId: 'sec@paytm', payeeName: 'Test Payee', inrPer100Credits: '100' }],
  ] as [string, unknown][]) {
    const badSettings = await request('/api/admin/settings', {
      method: 'PATCH',
      cookie: adminCookie,
      body,
    });
    check(`Settings reject ${label}`, badSettings.status === 400);
  }

  const newSettings = await request('/api/admin/settings', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { upiId: 'secpay@paytm', payeeName: 'Security Payee', inrPer100Credits: 100 },
  });
  const adminPaytmAfter = (stateOf(newSettings).paytm ?? {}) as JsonRecord;
  check(
    'Admin can set credit price, UPI ID and payee name',
    newSettings.status === 200 &&
      adminPaytmAfter.upiId === 'secpay@paytm' &&
      adminPaytmAfter.payeeName === 'Security Payee' &&
      adminPaytmAfter.inrPer100Credits === 100
  );

  const aliceSettingsState = await request('/api/state', { cookie: aliceCookie });
  const alicePaytm = (stateOf(aliceSettingsState).paytm ?? {}) as JsonRecord;
  check(
    'All users see the new QR settings',
    alicePaytm.upiId === 'secpay@paytm' &&
      alicePaytm.inrPer100Credits === 100
  );

  const rateTxn = `${payTxn}-RATE`;
  const ratePay = await request('/api/wallet/payments', {
    method: 'POST',
    cookie: aliceCookie,
    body: { txnId: rateTxn, amountInr: 830, proofImage },
  });
  const ratePayment = listOf(stateOf(ratePay), 'payments').find(
    (item) => item.txnId === rateTxn
  );
  check(
    'New credit price is used for new payments',
    ratePay.status === 201 &&
      ratePayment?.creditCents === 830 &&
      ratePayment?.amountPaise === 83000
  );

  const restoreSettings = await request('/api/admin/settings', {
    method: 'PATCH',
    cookie: adminCookie,
    body: originalPaytm,
  });
  const restoredPaytm = (stateOf(restoreSettings).paytm ?? {}) as JsonRecord;
  check(
    'Admin can restore the original settings',
    restoreSettings.status === 200 &&
      restoredPaytm.upiId === originalPaytm.upiId &&
      restoredPaytm.inrPer100Credits === originalPaytm.inrPer100Credits
  );
  originalSettingsForCleanup = null;

  section('Wallet and profile rules');

  const xssRename = await request('/api/auth/me', {
    method: 'PATCH',
    cookie: carolCookie,
    body: { username: '<script>alert(1)</script>' },
  });
  check('Username update rejects markup', xssRename.status === 400);

  const rename = await request('/api/auth/me', {
    method: 'PATCH',
    cookie: carolCookie,
    body: { username: 'Carol Updated', role: 'admin' },
  });
  const renamedUser = (rename.data?.user ?? {}) as JsonRecord;
  check(
    'Username update works and cannot change the role',
    rename.status === 200 &&
      renamedUser.username === 'Carol Updated' &&
      renamedUser.role === 'user'
  );
  const carolAfterRename = await request('/api/state', { cookie: carolCookie });
  check(
    'Updated username appears in the server state',
    stateOf(carolAfterRename).username === 'Carol Updated'
  );

  const fakeRoleCookie = await request('/api/state', {
    cookie: `${aliceCookie}; lp_role=admin`,
  });
  check(
    'A client-set role cookie grants nothing',
    fakeRoleCookie.status === 200 &&
      stateOf(fakeRoleCookie).adminOverview === undefined
  );

  section('Super reseller and custom keys');

  const customKeyValue = `CUST-${runId}`.toUpperCase();
  const userCustom = await request('/api/keys/custom', {
    method: 'POST',
    cookie: aliceCookie,
    body: {
      productId: 'drip-android-apkmod',
      validityId: '1d',
      keys: [customKeyValue],
    },
  });
  check('Regular user cannot create custom keys', userCustom.status === 403);

  const userRoleChange = await request(
    `/api/admin/users/${encodeURIComponent(aliceId)}/role`,
    { method: 'POST', cookie: aliceCookie, body: { role: 'super_reseller' } }
  );
  check('Regular user cannot change roles', userRoleChange.status === 403);

  const promote = await request(
    `/api/admin/users/${encodeURIComponent(aliceId)}/role`,
    { method: 'POST', cookie: adminCookie, body: { role: 'super_reseller' } }
  );
  const promotedUser = listOf(
    (stateOf(promote).adminOverview ?? {}) as JsonRecord,
    'users'
  ).find((u) => u.id === aliceId);
  check(
    'Admin can make a user a super reseller',
    promote.status === 200 && promotedUser?.role === 'super_reseller'
  );

  const badRoleValue = await request(
    `/api/admin/users/${encodeURIComponent(aliceId)}/role`,
    { method: 'POST', cookie: adminCookie, body: { role: 'admin' } }
  );
  check('Role endpoint rejects the admin role', badRoleValue.status === 400);

  const adminAccount = adminUsersList.find(
    (u) => u.role === 'admin' && u.email === ADMIN_EMAIL
  );
  const demoteAdmin = await request(
    `/api/admin/users/${encodeURIComponent(String(adminAccount?.id ?? 'not-a-uuid'))}/role`,
    { method: 'POST', cookie: adminCookie, body: { role: 'user' } }
  );
  check('Admin cannot demote an admin account', demoteAdmin.status === 409);

  const alicePreCustom = await request('/api/state', { cookie: aliceCookie });
  const preCustomBalance = stateOf(alicePreCustom).balanceCents;
  const customRes = await request('/api/keys/custom', {
    method: 'POST',
    cookie: aliceCookie,
    body: {
      productId: 'drip-android-apkmod',
      validityId: '1d',
      keys: [customKeyValue],
    },
  });
  const customKeys = Array.isArray(customRes.data?.generated)
    ? (customRes.data?.generated as JsonRecord[])
    : [];
  const customRecord = (customKeys[0] ?? {}) as JsonRecord;
  if (typeof customRecord.key === 'string') keyValues.push(customRecord.key);
  check(
    'Super reseller can generate a custom key',
    customRes.status === 201 &&
      customRecord.key === customKeyValue &&
      customRecord.costCents === 100
  );
  check(
    'Custom key uses the server price',
    typeof preCustomBalance === 'number' &&
      stateOf(customRes).balanceCents === preCustomBalance - 100
  );

  const duplicateCustom = await request('/api/keys/custom', {
    method: 'POST',
    cookie: aliceCookie,
    body: {
      productId: 'drip-android-apkmod',
      validityId: '1d',
      keys: [customKeyValue],
    },
  });
  check('Duplicate custom key is rejected', duplicateCustom.status === 409);

  const invalidCustom = await request('/api/keys/custom', {
    method: 'POST',
    cookie: aliceCookie,
    body: {
      productId: 'drip-android-apkmod',
      validityId: '1d',
      keys: ['bad key!'],
    },
  });
  check('Invalid custom key is rejected', invalidCustom.status === 400);

  const shortCustom = await request('/api/keys/custom', {
    method: 'POST',
    cookie: aliceCookie,
    body: {
      productId: 'drip-android-apkmod',
      validityId: '1d',
      keys: ['AB'],
    },
  });
  check('Custom key shorter than 4 characters is rejected', shortCustom.status === 400);

  const customVerify = await request('/api/keys/verify', {
    method: 'POST',
    cookie: carolCookie,
    body: { key: customKeyValue },
  });
  check(
    'Custom key can be verified for activation',
    customVerify.status === 200 &&
      (customVerify.data?.request as JsonRecord | undefined)?.status === 'pending'
  );

  const superAdminRoute = await request(
    `/api/admin/keys/${encodeURIComponent(String(customRecord.id ?? ''))}/activate`,
    { method: 'POST', cookie: aliceCookie, body: {} }
  );
  check(
    'Super reseller cannot use admin key routes',
    superAdminRoute.status === 403
  );

  section('Sign out and session invalidation');

  const signOutCarol = await request('/api/auth/signout', {
    method: 'POST',
    cookie: carolCookie,
    body: {},
  });
  check('Sign out succeeds and clears the cookie', signOutCarol.status === 200);

  const oldCarolSession = await request('/api/auth/me', {
    cookie: carolCookie,
  });
  check(
    'Old session token is rejected after sign out',
    oldCarolSession.status === 401
  );

  const aliceSignOut = await request('/api/auth/signout', {
    method: 'POST',
    cookie: aliceCookie,
    body: {},
  });
  check('Second user can sign out', aliceSignOut.status === 200);
  const oldAliceSession = await request('/api/auth/me', {
    cookie: aliceCookie,
  });
  check(
    'Second user session is invalidated after sign out',
    oldAliceSession.status === 401
  );

  void adminCookie;
}

try {
  await runChecks();
} catch (error) {
  failed++;
  console.error(
    '\nFAIL  Test run stopped early:',
    error instanceof Error ? error.message : error
  );
} finally {
  await cleanup();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
