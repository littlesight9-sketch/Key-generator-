import path from 'node:path';
import { randomUUID } from 'node:crypto';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import {
  config,
  MAX_CUSTOM_KEYS_PER_REQUEST,
  MAX_PASSWORD_LENGTH,
  MAX_PAYMENT_INR,
  MAX_PAYMENT_PROOF_CHARS,
  MAX_PENDING_PAYMENTS,
  MIN_PAYMENT_INR,
  STARTING_CREDIT_CENTS,
} from './config';
import { initSchema, pool, withTransaction } from './db';
import {
  UPI_PATTERN,
  ensureDefaultSettings,
  getSettings,
  saveSettings,
} from './settings';
import {
  clearLoginFailures,
  clientIp,
  createSession,
  currentUser,
  destroyCurrentSession,
  getLoginLockMs,
  recordLoginFailure,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  toPublicUser,
  type UserRow,
} from './auth';
import {
  PASSWORD_ALGO,
  dummyPasswordCheck,
  generateHwid,
  generateKeyString,
  hashPassword,
  isValidEmail,
  normalizeEmail,
  sanitizeUsername,
  validatePassword,
  validateUsername,
  verifyPassword,
} from './crypto';
import {
  KEY_SELECT,
  REQUEST_SELECT,
  addLog,
  addLogForOwnerAndAdmin,
  buildState,
  mapKey,
  mapRequest,
  type KeyRow,
  type RequestRow,
} from './state';
import {
  PRODUCTS,
  VALIDITY_OPTIONS,
  computeUnitPriceCents,
  formatCredits,
} from '../src/lib/licenseEngine';
import type {
  LicenseKeyRecord,
  LicenseStatus,
  PublicUser,
} from '../src/types/license';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy ? 1 : false);
app.set('query parser', 'simple');

/* ------------------------------ Security headers ---------------------- */

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: config.isProduction
      ? { maxAge: 15552000, includeSubDomains: true }
      : false,
    referrerPolicy: { policy: 'no-referrer' },
  })
);

/* ------------------------------ Error helpers ------------------------- */

class HttpError extends Error {
  status: number;
  retryAfterSec?: number;

  constructor(status: number, message: string, retryAfterSec?: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown>;

function wrap(handler: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Invalid request body.');
  }
  return value as Record<string, unknown>;
}

function requiredText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new HttpError(400, 'Invalid request.');
  }
  return value;
}

function uuidParam(req: Request): string {
  const value = req.params.id;
  if (
    typeof value !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  ) {
    throw new HttpError(404, 'Not found.');
  }
  return value;
}

/* ------------------------------ Request guards ------------------------ */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function isAllowedOrigin(req: Request, origin: string): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;

  const allowedHosts = new Set<string>();
  const host = req.get('host');
  if (host) allowedHosts.add(host.trim().toLowerCase());
  const forwardedHost = req.get('x-forwarded-host')?.split(',')[0];
  if (forwardedHost) allowedHosts.add(forwardedHost.trim().toLowerCase());
  for (const raw of config.appOrigins) {
    try {
      allowedHosts.add(new URL(raw).host.toLowerCase());
    } catch {
      // Ignore malformed entries in configuration.
    }
  }

  return allowedHosts.has(url.host.toLowerCase());
}

// Same-site cookies stop most CSRF. This header check also blocks requests
// from another site, including requests that try to avoid the cookie rule.
function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  if (req.get('x-csrf') !== '1') {
    res.status(403).json({ error: 'Request blocked.' });
    return;
  }
  if (req.get('sec-fetch-site')?.toLowerCase() === 'cross-site') {
    res.status(403).json({ error: 'Request blocked.' });
    return;
  }
  const origin = req.get('origin');
  if (origin && !isAllowedOrigin(req, origin)) {
    res.status(403).json({ error: 'Request blocked.' });
    return;
  }
  next();
}

app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/api', csrfProtection);
app.use('/api', (req, res, next) => {
  if (
    ['POST', 'PUT', 'PATCH'].includes(req.method) &&
    !req.is('application/json')
  ) {
    res.status(415).json({ error: 'Use JSON for this request.' });
    return;
  }
  next();
});
const jsonSmall = express.json({ limit: '32kb', strict: true });
const jsonLarge = express.json({ limit: '3mb', strict: true });
// Payment proof screenshots need a larger JSON body. Other routes stay small.
app.use((req, res, next) => {
  if (req.path === '/api/wallet/payments' && req.method === 'POST') {
    jsonLarge(req, res, next);
    return;
  }
  jsonSmall(req, res, next);
});

/* ------------------------------ Rate limits --------------------------- */

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1200,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Try again later.' },
  })
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Try again later.' },
});

const paymentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many payment requests. Try again later.' },
});

/* ------------------------------ Health -------------------------------- */

app.get(
  '/api/health',
  wrap(async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  })
);

/* ------------------------------ Auth routes --------------------------- */

app.post(
  '/api/auth/signup',
  authLimiter,
  wrap(async (req, res) => {
    const body = asRecord(req.body);
    const username = sanitizeUsername(requiredText(body.username, 200));
    const email = normalizeEmail(requiredText(body.email, 400));
    const password = requiredText(body.password, 500);

    const nameError = validateUsername(username);
    if (nameError) throw new HttpError(400, nameError);
    if (!isValidEmail(email)) {
      throw new HttpError(400, 'Enter a valid email address.');
    }
    const passwordError = validatePassword(password);
    if (passwordError) throw new HttpError(400, passwordError);

    const credentials = await hashPassword(password);
    let userRow: UserRow;

    try {
      userRow = await withTransaction(async (client) => {
        // The role is always set here. A role sent by the client is ignored.
        const inserted = await client.query<UserRow>(
          `INSERT INTO users (username, email, role, password_hash, password_salt, password_algo)
           VALUES ($1, $2, 'user', $3, $4, $5)
           RETURNING id, username, email, role, created_at`,
          [
            username,
            email,
            credentials.passwordHash,
            credentials.passwordSalt,
            credentials.passwordAlgo,
          ]
        );
        const row = inserted.rows[0];
        await client.query(
          'INSERT INTO wallets (user_id, balance_cents) VALUES ($1, $2)',
          [row.id, STARTING_CREDIT_CENTS]
        );
        await addLog(
          client,
          row.id,
          row.id,
          'Reseller Wallet Funded',
          'Welcome demo credit',
          STARTING_CREDIT_CENTS
        );
        return row;
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new HttpError(
          409,
          'Could not create the account with those details. Try signing in.'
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
  '/api/auth/signin',
  authLimiter,
  wrap(async (req, res) => {
    const body = asRecord(req.body);
    const rawEmail = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const email = normalizeEmail(rawEmail);

    if (
      !isValidEmail(email) ||
      !password ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const ip = clientIp(req);
    const lockMs = await getLoginLockMs(email, ip);
    if (lockMs > 0) {
      const seconds = Math.ceil(lockMs / 1000);
      throw new HttpError(
        429,
        `Too many failed attempts. Try again in ${seconds} seconds.`,
        seconds
      );
    }

    const { rows } = await pool.query<UserRow>(
      `SELECT id, username, email, role, created_at,
              password_hash, password_salt, password_algo
       FROM users
       WHERE email = $1`,
      [email]
    );
    const row = rows[0];

    const passwordIsValid = row
      ? await verifyPassword(
          password,
          row.password_hash as Buffer,
          row.password_salt as Buffer,
          row.password_algo ?? ''
        )
      : (await dummyPasswordCheck(password), false);

    if (!row || !passwordIsValid) {
      const failure = await recordLoginFailure(email, ip);
      if (failure.locked) {
        throw new HttpError(
          429,
          `Too many failed attempts. Try again in ${failure.retryAfterSec} seconds.`,
          failure.retryAfterSec
        );
      }
      throw new HttpError(401, 'Invalid email or password.');
    }

    await clearLoginFailures(email, ip);
    const token = await createSession(row.id);
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(row) });
  })
);

app.post(
  '/api/auth/signout',
  wrap(async (req, res) => {
    await destroyCurrentSession(req, res);
    res.json({ ok: true });
  })
);

app.get(
  '/api/auth/me',
  requireAuth,
  wrap(async (_req, res) => {
    res.json({ user: currentUser(res) });
  })
);

app.patch(
  '/api/auth/me',
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);
    const username = sanitizeUsername(requiredText(body.username, 200));
    const nameError = validateUsername(username);
    if (nameError) throw new HttpError(400, nameError);

    const { rows } = await pool.query<UserRow>(
      `UPDATE users
       SET username = $2, updated_at = now()
       WHERE id = $1
       RETURNING id, username, email, role, created_at`,
      [user.id, username]
    );
    if (!rows[0]) throw new HttpError(404, 'Account not found.');
    res.json({ user: toPublicUser(rows[0]) });
  })
);

/* ------------------------------ Platform state ------------------------ */

app.get(
  '/api/state',
  requireAuth,
  wrap(async (_req, res) => {
    res.json({ state: await buildState(currentUser(res)) });
  })
);

app.post(
  '/api/keys/generate',
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);

    const productId =
      typeof body.productId === 'string' ? body.productId : '';
    const validityId =
      typeof body.validityId === 'string' ? body.validityId : '';
    const quantity = body.quantity;

    const product = PRODUCTS.find((item) => item.id === productId);
    const validity = VALIDITY_OPTIONS.find((item) => item.id === validityId);
    if (!product || !validity) {
      throw new HttpError(400, 'Unknown product or validity option.');
    }
    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 100
    ) {
      throw new HttpError(
        400,
        'Quantity must be a whole number from 1 to 100.'
      );
    }

    // Price comes from the server catalog, never from the request body.
    const unitCents = computeUnitPriceCents(product, validity);
    const totalCents = unitCents * quantity;

    const generated = await withTransaction(async (client) => {
      const walletResult = await client.query<{ balance_cents: number }>(
        'SELECT balance_cents FROM wallets WHERE user_id = $1 FOR UPDATE',
        [user.id]
      );
      const balance = walletResult.rows[0]?.balance_cents;
      if (balance === undefined) {
        throw new HttpError(409, 'Wallet not found.');
      }
      if (balance < totalCents) {
        throw new HttpError(
          409,
          `Insufficient credit (${formatCredits(
            balance
          )} available, ${formatCredits(totalCents)} required).`
        );
      }

      const now = new Date();
      const records: LicenseKeyRecord[] = [];

      for (let index = 0; index < quantity; index++) {
        let inserted: { id: string; key: string } | null = null;

        // A collision is extremely rare. ON CONFLICT avoids aborting the
        // transaction if it happens.
        for (let attempt = 0; attempt < 8 && !inserted; attempt++) {
          const id = randomUUID();
          const keyValue = generateKeyString();
          const result = await client.query<{ id: string; key: string }>(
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
              now,
            ]
          );
          if (result.rows[0]) inserted = result.rows[0];
        }

        if (!inserted) {
          throw new HttpError(500, 'Could not create a unique key. Try again.');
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
          status: 'unused',
          hwid: null,
          createdAtIso: now.toISOString(),
          activatedAtIso: null,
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
        `Generated ${quantity} ${quantity === 1 ? 'key' : 'keys'}`,
        `${product.name} · ${validity.daysLabel}`,
        -totalCents
      );

      return records;
    });

    res.status(201).json({ state: await buildState(user), generated });
  })
);

// Only a super reseller or an admin can create keys with a custom value.
app.post(
  '/api/keys/custom',
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    if (user.role !== 'super_reseller' && user.role !== 'admin') {
      throw new HttpError(
        403,
        'Super reseller access is required for this action.'
      );
    }

    const body = asRecord(req.body);
    const productId =
      typeof body.productId === 'string' ? body.productId : '';
    const validityId =
      typeof body.validityId === 'string' ? body.validityId : '';
    const rawKeys = body.keys;

    const product = PRODUCTS.find((item) => item.id === productId);
    const validity = VALIDITY_OPTIONS.find((item) => item.id === validityId);
    if (!product || !validity) {
      throw new HttpError(400, 'Unknown product or validity option.');
    }
    if (
      !Array.isArray(rawKeys) ||
      rawKeys.length < 1 ||
      rawKeys.length > MAX_CUSTOM_KEYS_PER_REQUEST
    ) {
      throw new HttpError(
        400,
        `Add 1 to ${MAX_CUSTOM_KEYS_PER_REQUEST} custom keys.`
      );
    }

    const keys: string[] = [];
    for (const raw of rawKeys) {
      if (typeof raw !== 'string') {
        throw new HttpError(400, 'Invalid custom key.');
      }
      const value = raw.trim().toUpperCase();
      if (!/^[A-Z0-9-]{4,64}$/.test(value)) {
        throw new HttpError(
          400,
          'Custom keys must be 4 to 64 characters. Use letters, numbers and dashes.'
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
      const walletResult = await client.query<{ balance_cents: number }>(
        'SELECT balance_cents FROM wallets WHERE user_id = $1 FOR UPDATE',
        [user.id]
      );
      const balance = walletResult.rows[0]?.balance_cents;
      if (balance === undefined) {
        throw new HttpError(409, 'Wallet not found.');
      }
      if (balance < totalCents) {
        throw new HttpError(
          409,
          `Insufficient credit (${formatCredits(
            balance
          )} available, ${formatCredits(totalCents)} required).`
        );
      }

      const now = new Date();
      const records: LicenseKeyRecord[] = [];

      for (const keyValue of keys) {
        const result = await client.query<{ id: string; key: string }>(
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
            now,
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
          status: 'unused',
          hwid: null,
          createdAtIso: now.toISOString(),
          activatedAtIso: null,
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
        `Generated ${keys.length} custom ${
          keys.length === 1 ? 'key' : 'keys'
        }`,
        `${product.name} · ${validity.daysLabel}`,
        -totalCents
      );

      return records;
    });

    res.status(201).json({ state: await buildState(user), generated });
  })
);

// Verify a key and open an activation request when the key is unused.
app.post(
  '/api/keys/verify',
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);
    const rawKey =
      typeof body.key === 'string' ? body.key.trim().toUpperCase() : '';

    if (
      !rawKey ||
      rawKey.length > 64 ||
      !/^[A-Z0-9-]{4,64}$/.test(rawKey)
    ) {
      res.status(404).json({
        ok: false,
        message: 'No matching key found. Check the key and try again.',
      });
      return;
    }

    const outcome = await withTransaction(async (client) => {
      const keyResult = await client.query<KeyRow>(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.key_value = $1
         FOR UPDATE`,
        [rawKey]
      );
      const key = keyResult.rows[0];
      if (!key) return null;

      if (key.status === 'unused') {
        let pendingResult = await client.query<RequestRow>(
          `SELECT ${REQUEST_SELECT}
           FROM activation_requests r
           JOIN license_keys k ON k.id = r.key_id
           WHERE r.key_id = $1 AND r.status = 'pending'
           LIMIT 1`,
          [key.id]
        );

        let created = false;
        if (pendingResult.rows.length === 0) {
          const inserted = await client.query<{ id: string }>(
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
              'Activation Requested',
              key.key,
              null
            );
          }
          pendingResult = await client.query<RequestRow>(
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
          created,
        };
      }

      const latestResult = await client.query<RequestRow>(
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
        created: false,
      };
    });

    if (!outcome) {
      res.status(404).json({
        ok: false,
        message: 'No matching key found. Check the key and try again.',
      });
      return;
    }

    const message =
      outcome.key.status === 'active'
        ? 'This key is already active.'
        : outcome.key.status === 'revoked'
        ? 'This key was revoked and cannot be activated.'
        : outcome.created
        ? 'Activation request sent. Waiting for admin approval.'
        : 'Activation request is already pending admin approval.';

    res.json({
      ok: outcome.key.status !== 'revoked',
      message,
      key: mapKey(outcome.key),
      request: outcome.request ? mapRequest(outcome.request) : null,
      state: await buildState(user),
    });
  })
);

// A key owner or an admin can clear the HWID binding.
app.post(
  '/api/keys/:id/reset-hwid',
  requireAuth,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<KeyRow>(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const row = rows[0];

      // A non-owner gets the same answer as an unknown key.
      if (!row || (row.owner_id !== user.id && user.role !== 'admin')) {
        throw new HttpError(404, 'License key not found.');
      }
      if (row.status === 'revoked') {
        throw new HttpError(409, 'A revoked key cannot be changed.');
      }
      if (row.status === 'unused' && row.hwid === null) return;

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
        'HWID Lock Reset',
        row.key,
        null
      );
    });

    res.json({ state: await buildState(user) });
  })
);

// Revoking and deleting are admin-only.
app.post(
  '/api/keys/:id/revoke',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<KeyRow>(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, 'License key not found.');
      if (row.status === 'revoked') return;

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
        'Revoked License Key',
        row.key,
        null
      );
    });

    res.json({ state: await buildState(actor) });
  })
);

app.delete(
  '/api/keys/:id',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<KeyRow>(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, 'License key not found.');
      if (row.status !== 'revoked') {
        throw new HttpError(409, 'Only revoked keys can be deleted.');
      }

      await addLogForOwnerAndAdmin(
        client,
        row.owner_id,
        actor,
        'Deleted Revoked License Key',
        row.key,
        null
      );
      await client.query('DELETE FROM license_keys WHERE id = $1', [id]);
    });

    res.json({ state: await buildState(actor) });
  })
);

/* ------------------------------ Admin routes -------------------------- */

app.post(
  '/api/admin/requests/:id/approve',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<
        RequestRow & { key_status: LicenseStatus; key_hwid: string | null }
      >(
        `SELECT ${REQUEST_SELECT}, k.status AS key_status, k.hwid AS key_hwid
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         WHERE r.id = $1
         FOR UPDATE OF r, k`,
        [id]
      );
      const request = rows[0];
      if (!request) {
        throw new HttpError(404, 'Activation request not found.');
      }
      if (request.status !== 'pending') {
        throw new HttpError(409, 'This request is already resolved.');
      }
      if (request.key_status === 'revoked') {
        throw new HttpError(
          409,
          'This key was revoked and cannot be activated.'
        );
      }

      let hwid = request.key_hwid;
      if (request.key_status === 'unused') {
        hwid = hwid ?? generateHwid('ADM');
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
        'License Key Activated',
        `${request.key}${hwid ? ` · ${hwid}` : ''}`,
        null
      );
    });

    res.json({ state: await buildState(actor) });
  })
);

app.post(
  '/api/admin/requests/:id/reject',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<RequestRow>(
        `SELECT ${REQUEST_SELECT}
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         WHERE r.id = $1
         FOR UPDATE OF r, k`,
        [id]
      );
      const request = rows[0];
      if (!request) {
        throw new HttpError(404, 'Activation request not found.');
      }
      if (request.status !== 'pending') {
        throw new HttpError(409, 'This request is already resolved.');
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
        'Activation Request Declined',
        request.key,
        null
      );
    });

    res.json({ state: await buildState(actor) });
  })
);

app.post(
  '/api/admin/keys/:id/activate',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<KeyRow>(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.id = $1
         FOR UPDATE`,
        [id]
      );
      const key = rows[0];
      if (!key) throw new HttpError(404, 'License key not found.');
      if (key.status === 'revoked') {
        throw new HttpError(
          409,
          'This key was revoked and cannot be activated.'
        );
      }

      if (key.status === 'unused') {
        const hwid = key.hwid ?? generateHwid('ADM');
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
          'License Key Activated',
          `${key.key} · ${hwid}`,
          null
        );
      }
    });

    res.json({ state: await buildState(actor) });
  })
);

/* ------------------------------ Admin payments and roles ------------- */

app.post(
  '/api/admin/payments/:id/approve',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<{
        id: string;
        user_id: string;
        amount_paise: number;
        credit_cents: number;
        txn_id: string;
        status: string;
      }>(
        `SELECT id, user_id, amount_paise, credit_cents, txn_id, status
         FROM payment_requests
         WHERE id = $1
         FOR UPDATE`,
        [id]
      );
      const payment = rows[0];
      if (!payment) {
        throw new HttpError(404, 'Payment request not found.');
      }
      if (payment.status !== 'pending') {
        throw new HttpError(409, 'This payment request is already resolved.');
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
        'Payment Approved',
        `₹${(payment.amount_paise / 100).toFixed(2)} · Txn ${payment.txn_id}`,
        payment.credit_cents
      );
    });

    res.json({ state: await buildState(actor) });
  })
);

app.post(
  '/api/admin/payments/:id/reject',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);

    await withTransaction(async (client) => {
      const { rows } = await client.query<{
        user_id: string;
        amount_paise: number;
        txn_id: string;
        status: string;
      }>(
        `SELECT user_id, amount_paise, txn_id, status
         FROM payment_requests
         WHERE id = $1
         FOR UPDATE`,
        [id]
      );
      const payment = rows[0];
      if (!payment) {
        throw new HttpError(404, 'Payment request not found.');
      }
      if (payment.status !== 'pending') {
        throw new HttpError(409, 'This payment request is already resolved.');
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
        'Payment Rejected',
        `₹${(payment.amount_paise / 100).toFixed(2)} · Txn ${payment.txn_id}`,
        null
      );
    });

    res.json({ state: await buildState(actor) });
  })
);

app.post(
  '/api/admin/users/:id/role',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const id = uuidParam(req);
    const body = asRecord(req.body);
    const role = body.role;

    if (role !== 'user' && role !== 'super_reseller') {
      throw new HttpError(400, 'Choose a valid role.');
    }
    if (id === actor.id) {
      throw new HttpError(409, 'You cannot change your own role.');
    }

    await withTransaction(async (client) => {
      const { rows } = await client.query<{ id: string; role: string }>(
        'SELECT id, role FROM users WHERE id = $1 FOR UPDATE',
        [id]
      );
      const target = rows[0];
      if (!target) throw new HttpError(404, 'User not found.');
      if (target.role === 'admin') {
        throw new HttpError(409, 'An admin role cannot be changed here.');
      }
      if (target.role === role) return;

      await client.query(
        'UPDATE users SET role = $2, updated_at = now() WHERE id = $1',
        [id, role]
      );
      await addLogForOwnerAndAdmin(
        client,
        target.id,
        actor,
        'Account Role Updated',
        role === 'super_reseller' ? 'Role: Super Reseller' : 'Role: User',
        null
      );
    });

    res.json({ state: await buildState(actor) });
  })
);

/* ------------------------------ Admin settings ------------------------ */

// Admin sets the credit price and the Paytm QR details for all users.
app.patch(
  '/api/admin/settings',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actor = currentUser(res);
    const body = asRecord(req.body);
    const upiId = typeof body.upiId === 'string' ? body.upiId.trim() : '';
    const payeeName =
      typeof body.payeeName === 'string' ? body.payeeName.trim() : '';
    const rate = body.inrPer100Credits;

    if (upiId.length > 129 || !UPI_PATTERN.test(upiId)) {
      throw new HttpError(400, 'Enter a valid UPI ID. Example: name@paytm.');
    }
    if (
      payeeName.length < 2 ||
      payeeName.length > 60 ||
      /[\u0000-\u001f\u007f]/.test(payeeName)
    ) {
      throw new HttpError(400, 'Payee name must have 2 to 60 characters.');
    }
    if (
      typeof rate !== 'number' ||
      !Number.isFinite(rate) ||
      rate < 1 ||
      rate > 100000
    ) {
      throw new HttpError(
        400,
        'Credit price must be between ₹1 and ₹100000 for 100 credits.'
      );
    }

    await withTransaction(async (client) => {
      await saveSettings(client, {
        upiId,
        payeeName,
        inrPer100Credits: Math.round(rate * 100) / 100,
      });
      await addLog(
        client,
        actor.id,
        actor.id,
        'Platform Settings Updated',
        `₹${(Math.round(rate * 100) / 100).toFixed(2)} per 100 credits · ${upiId}`,
        null
      );
    });

    res.json({ state: await buildState(actor) });
  })
);

/* ------------------------------ Wallet / settings --------------------- */

// Paytm proof payment: the balance changes only after an admin approves it.
const PROOF_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

app.post(
  '/api/wallet/payments',
  requireAuth,
  paymentLimiter,
  wrap(async (req, res) => {
    const user = currentUser(res);
    const body = asRecord(req.body);
    const txnId = typeof body.txnId === 'string' ? body.txnId.trim() : '';
    const amountInr = body.amountInr;
    const proofImage = body.proofImage;

    if (!/^[A-Za-z0-9-]{4,64}$/.test(txnId)) {
      throw new HttpError(400, 'Enter a valid transaction ID.');
    }
    if (typeof amountInr !== 'number' || !Number.isFinite(amountInr)) {
      throw new HttpError(400, 'Enter a valid amount.');
    }
    const amountPaise = Math.round(amountInr * 100);
    if (Math.abs(amountInr * 100 - amountPaise) > 1e-6) {
      throw new HttpError(400, 'Use no more than 2 decimal places.');
    }
    if (
      amountPaise < MIN_PAYMENT_INR * 100 ||
      amountPaise > MAX_PAYMENT_INR * 100
    ) {
      throw new HttpError(
        400,
        `Amount must be between ₹${MIN_PAYMENT_INR} and ₹${MAX_PAYMENT_INR}.`
      );
    }
    if (
      typeof proofImage !== 'string' ||
      proofImage.length > MAX_PAYMENT_PROOF_CHARS ||
      !PROOF_PATTERN.test(proofImage)
    ) {
      throw new HttpError(400, 'Add a PNG, JPG or WebP payment screenshot.');
    }

    const settings = await getSettings();
    const creditCents = Math.max(
      1,
      Math.round(amountPaise / settings.inrPer100Credits)
    );

    try {
      await withTransaction(async (client) => {
        const pending = await client.query<{ count: string }>(
          `SELECT count(*)::text AS count
           FROM payment_requests
           WHERE user_id = $1 AND status = 'pending'`,
          [user.id]
        );
        if (Number(pending.rows[0]?.count ?? 0) >= MAX_PENDING_PAYMENTS) {
          throw new HttpError(
            409,
            'You already have the maximum number of pending payment requests.'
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
          'Payment Submitted',
          `₹${(amountPaise / 100).toFixed(2)} · Txn ${txnId} · waiting for admin approval`,
          null
        );
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new HttpError(409, 'This transaction ID was already submitted.');
      }
      throw error;
    }

    res.status(201).json({ state: await buildState(user) });
  })
);

// Clears only the signed-in user's workspace. It never re-seeds free credit.
app.post(
  '/api/state/reset',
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
      await client.query('DELETE FROM license_keys WHERE owner_id = $1', [
        user.id,
      ]);
      await client.query('DELETE FROM activity_logs WHERE user_id = $1', [
        user.id,
      ]);
      await client.query('DELETE FROM payment_requests WHERE user_id = $1', [
        user.id,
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

/* ------------------------------ 404 / static / errors ----------------- */

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

if (config.isProduction) {
  const distDir = path.join(process.cwd(), 'dist');
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(distDir, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

app.use(
  (
    error: unknown,
    _req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof HttpError) {
      if (error.retryAfterSec) {
        res.setHeader('Retry-After', String(error.retryAfterSec));
      }
      res.status(error.status).json({ error: error.message });
      return;
    }
    const type = (error as { type?: string } | null)?.type;
    if (type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body is too large.' });
      return;
    }
    if (type === 'entity.parse.failed' || error instanceof SyntaxError) {
      res.status(400).json({ error: 'Invalid JSON body.' });
      return;
    }
    if ((error as { code?: string } | null)?.code === '22P02') {
      res.status(400).json({ error: 'Invalid request.' });
      return;
    }

    console.error(
      '[api] Unhandled error:',
      error instanceof Error ? error.message : 'unknown error'
    );
    res.status(500).json({ error: 'Server error.' });
  }
);

/* ------------------------------ Seed admin ---------------------------- */

async function seedAdmin(): Promise<void> {
  const email = normalizeEmail(config.seedAdminEmail);
  const password = config.seedAdminPassword;

  if (!isValidEmail(email) || validatePassword(password)) {
    console.warn(
      '[api] Admin seed skipped: set SEED_ADMIN_EMAIL and a strong SEED_ADMIN_PASSWORD.'
    );
    return;
  }

  const existing = await pool.query<{ id: string }>(
    'SELECT id FROM users WHERE email = $1',
    [email]
  );
  // Never promote an existing account here. The seed only creates a new admin.
  if ((existing.rowCount ?? 0) > 0) return;

  const credentials = await hashPassword(password);
  try {
    await withTransaction(async (client) => {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (username, email, role, password_hash, password_salt, password_algo)
         VALUES ($1, $2, 'admin', $3, $4, $5)
         ON CONFLICT (email) DO NOTHING
         RETURNING id`,
        [
          'Admin',
          email,
          credentials.passwordHash,
          credentials.passwordSalt,
          PASSWORD_ALGO,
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
        'Reseller Wallet Funded',
        'Admin demo credit',
        STARTING_CREDIT_CENTS
      );
    });
    console.log(`[api] Admin account is ready: ${email}`);
  } catch (error) {
    if ((error as { code?: string }).code === '23505') return;
    throw error;
  }
}

async function main(): Promise<void> {
  await initSchema();
  await ensureDefaultSettings();
  await seedAdmin();

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[api] Server listening on port ${config.port} (${config.isProduction ? 'production' : 'development'})`
    );
  });

  const shutdown = (): void => {
    server.close(() => {
      void pool.end().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error: unknown) => {
  console.error(
    '[api] Failed to start:',
    error instanceof Error ? error.message : 'unknown error'
  );
  process.exit(1);
});

export type { PublicUser };
