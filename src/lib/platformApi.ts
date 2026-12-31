import type {
  ActivationRequest,
  LicenseKeyRecord,
  PlatformState,
  UserRole,
} from '../types/license';
import { apiJson, apiRequest } from './api';

interface StateResponse {
  state: PlatformState;
}

export interface ActivationLookupResult {
  ok: boolean;
  message: string;
  status: number;
  key?: LicenseKeyRecord | null;
  request?: ActivationRequest | null;
  state?: PlatformState;
}

export async function fetchPlatformState(): Promise<PlatformState> {
  const data = await apiJson<StateResponse>('/api/state');
  return data.state;
}

export async function generateKeys(input: {
  productId: string;
  validityId: string;
  quantity: number;
}): Promise<{ state: PlatformState; generated: LicenseKeyRecord[] }> {
  return apiJson('/api/keys/generate', { method: 'POST', body: input });
}

export async function submitActivationKey(
  key: string
): Promise<ActivationLookupResult> {
  const result = await apiRequest<{
    ok: boolean;
    message: string;
    key?: LicenseKeyRecord;
    request?: ActivationRequest | null;
    state: PlatformState;
  }>('/api/keys/verify', { method: 'POST', body: { key } });

  if (!result.ok || !result.data) {
    return { ok: false, message: result.message, status: result.status };
  }
  return { ...result.data, status: result.status };
}

export async function resetHwid(id: string): Promise<StateResponse> {
  return apiJson(`/api/keys/${encodeURIComponent(id)}/reset-hwid`, {
    method: 'POST',
    body: {},
  });
}

export async function revokeKey(id: string): Promise<StateResponse> {
  return apiJson(`/api/keys/${encodeURIComponent(id)}/revoke`, {
    method: 'POST',
    body: {},
  });
}

export async function deleteKey(id: string): Promise<StateResponse> {
  return apiJson(`/api/keys/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function approveActivationRequest(
  id: string
): Promise<StateResponse> {
  return apiJson(
    `/api/admin/requests/${encodeURIComponent(id)}/approve`,
    { method: 'POST', body: {} }
  );
}

export async function rejectActivationRequest(
  id: string
): Promise<StateResponse> {
  return apiJson(`/api/admin/requests/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: {},
  });
}

export async function activateKeyByAdmin(id: string): Promise<StateResponse> {
  return apiJson(`/api/admin/keys/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
    body: {},
  });
}

export async function generateCustomKeys(input: {
  productId: string;
  validityId: string;
  keys: string[];
}): Promise<{ state: PlatformState; generated: LicenseKeyRecord[] }> {
  return apiJson('/api/keys/custom', { method: 'POST', body: input });
}

export async function submitPayment(input: {
  txnId: string;
  amountInr: number;
  proofImage: string;
}): Promise<StateResponse> {
  return apiJson('/api/wallet/payments', { method: 'POST', body: input });
}

export async function approvePayment(id: string): Promise<StateResponse> {
  return apiJson(`/api/admin/payments/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: {},
  });
}

export async function rejectPayment(id: string): Promise<StateResponse> {
  return apiJson(`/api/admin/payments/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: {},
  });
}

export async function updateSettings(input: {
  upiId: string;
  payeeName: string;
  inrPer100Credits: number;
}): Promise<StateResponse> {
  return apiJson('/api/admin/settings', {
    method: 'PATCH',
    body: input,
  });
}

export async function setUserRole(
  id: string,
  role: Exclude<UserRole, 'admin'>
): Promise<StateResponse> {
  return apiJson(`/api/admin/users/${encodeURIComponent(id)}/role`, {
    method: 'POST',
    body: { role },
  });
}

export async function resetWorkspace(): Promise<StateResponse> {
  return apiJson('/api/state/reset', { method: 'POST', body: {} });
}
