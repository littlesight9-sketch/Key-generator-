import type { AppView, PublicUser, UserRole } from '../types/license';
import { apiJson, apiRequest } from './api';

/**
 * Browser-side auth client. Accounts and sessions live on the server.
 * The browser never sees a password hash. The session is an HttpOnly cookie.
 */

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_USERNAME_LENGTH = 24;
export const MIN_USERNAME_LENGTH = 3;

export interface AuthResult {
  ok: boolean;
  message: string;
  user?: PublicUser;
  status?: number;
}

/* ------------------------------ Access control ----------------------- */

export function canAccessView(role: UserRole, view: AppView): boolean {
  if (view === 'admin') return role === 'admin';
  if (view === 'custom') return role === 'super_reseller' || role === 'admin';
  return role === 'user' || role === 'super_reseller' || role === 'admin';
}

/* ------------------------------ Auth calls --------------------------- */

/** Reads the current user from the server session cookie. */
export async function loadCurrentAuth(): Promise<{ user: PublicUser } | null> {
  const result = await apiRequest<{ user: PublicUser }>('/api/auth/me');
  if (result.ok && result.data?.user) return { user: result.data.user };
  return null;
}

export async function signUp(input: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const result = await apiRequest<{ user: PublicUser }>('/api/auth/signup', {
    method: 'POST',
    body: input,
  });
  if (result.ok && result.data?.user) {
    return { ok: true, message: 'Account created.', user: result.data.user };
  }
  return { ok: false, message: result.message, status: result.status };
}

export async function signIn(input: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const result = await apiRequest<{ user: PublicUser }>('/api/auth/signin', {
    method: 'POST',
    body: input,
  });
  if (result.ok && result.data?.user) {
    return { ok: true, message: 'Signed in.', user: result.data.user };
  }
  return { ok: false, message: result.message, status: result.status };
}

export async function signOut(): Promise<void> {
  await apiRequest('/api/auth/signout', { method: 'POST', body: {} });
}

export async function updateUsername(username: string): Promise<AuthResult> {
  const result = await apiRequest<{ user: PublicUser }>('/api/auth/me', {
    method: 'PATCH',
    body: { username },
  });
  if (result.ok && result.data?.user) {
    return {
      ok: true,
      message: 'Username updated.',
      user: result.data.user,
    };
  }
  return { ok: false, message: result.message, status: result.status };
}

// Re-exported so existing imports keep a single entry point for auth helpers.
export { apiJson };
