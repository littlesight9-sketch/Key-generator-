import type { NextFunction, Request, Response } from 'express';
import type { PublicUser, UserRole } from '../src/types/license';
import {
  config,
  LOGIN_LOCK_MS,
  MAX_LOGIN_ATTEMPTS,
  MAX_SESSIONS_PER_USER,
  SESSION_COOKIE,
  SESSION_TTL_MS,
} from './config';
import {
  loginAttemptKey,
  randomSessionToken,
  sha256Hex,
} from './crypto';
import { pool, withTransaction } from './db';

export type UserRow = {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  created_at: Date | string;
  password_hash?: Buffer;
  password_salt?: Buffer;
  password_algo?: string;
};

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    createdAtIso: new Date(row.created_at).toISOString(),
  };
}

/* ------------------------------ Cookies ------------------------------- */

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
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

export function getSessionToken(req: Request): string | null {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return token;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.isProduction,
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.isProduction,
    path: '/',
  });
}

/* ------------------------------ Sessions ------------------------------ */

export async function createSession(userId: string): Promise<string> {
  const token = randomSessionToken();
  const tokenHash = sha256Hex(token);

  await pool.query('DELETE FROM sessions WHERE expires_at <= now()');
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

export async function destroyCurrentSession(
  req: Request,
  res: Response
): Promise<void> {
  const token = getSessionToken(req);
  if (token) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [
      sha256Hex(token),
    ]);
  }
  clearSessionCookie(res);
}

/* ------------------------------ Auth guards --------------------------- */

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = getSessionToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { rows } = await pool.query<UserRow>(
      `SELECT u.id, u.username, u.email, u.role, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256Hex(token)]
    );

    const row = rows[0];
    if (!row) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    res.locals.user = toPublicUser(row);
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  const user = res.locals.user as PublicUser | undefined;
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access is required for this action.' });
    return;
  }
  next();
}

export function currentUser(res: Response): PublicUser {
  return res.locals.user as PublicUser;
}

/* --------------------------- Login throttling ------------------------- */

export function clientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export async function getLoginLockMs(
  email: string,
  ip: string
): Promise<number> {
  const key = loginAttemptKey(email, ip, config.loginPepper);
  const { rows } = await pool.query<{ locked_until: Date | string | null }>(
    'SELECT locked_until FROM login_attempts WHERE attempt_key = $1',
    [key]
  );
  const lockedUntil = rows[0]?.locked_until;
  if (!lockedUntil) return 0;
  return Math.max(0, new Date(lockedUntil).getTime() - Date.now());
}

export async function recordLoginFailure(
  email: string,
  ip: string
): Promise<{ locked: boolean; retryAfterSec: number }> {
  const key = loginAttemptKey(email, ip, config.loginPepper);

  return withTransaction(async (client) => {
    // The first insert creates the row. ON CONFLICT keeps the current count.
    await client.query(
      `INSERT INTO login_attempts (attempt_key, email, fail_count, locked_until, updated_at)
       VALUES ($1, $2, 0, NULL, now())
       ON CONFLICT (attempt_key) DO NOTHING`,
      [key, email]
    );

    const { rows } = await client.query<{
      fail_count: number;
      locked_until: Date | string | null;
    }>(
      `SELECT fail_count, locked_until
       FROM login_attempts
       WHERE attempt_key = $1
       FOR UPDATE`,
      [key]
    );

    const row = rows[0];
    const now = Date.now();
    const lockedUntilMs = row.locked_until
      ? new Date(row.locked_until).getTime()
      : 0;

    // A concurrent request may have locked the account just before this one.
    if (lockedUntilMs > now) {
      return {
        locked: true,
        retryAfterSec: Math.ceil((lockedUntilMs - now) / 1000),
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
      return { locked: true, retryAfterSec: Math.ceil(LOGIN_LOCK_MS / 1000) };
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

export async function clearLoginFailures(
  email: string,
  ip: string
): Promise<void> {
  const key = loginAttemptKey(email, ip, config.loginPepper);
  await pool.query('DELETE FROM login_attempts WHERE attempt_key = $1', [key]);
}
