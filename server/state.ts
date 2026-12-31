import type {
  ActivationRequest,
  ActivationRequestStatus,
  ActivityLogItem,
  AdminUserItem,
  LicenseKeyRecord,
  LicenseStatus,
  PaymentRequest,
  PaymentStatus,
  PlatformState,
  PublicUser,
  UserRole,
} from '../src/types/license';
import { pool, type DbClient } from './db';
import { getSettings } from './settings';

export type KeyRow = {
  id: string;
  owner_id: string;
  key: string;
  product_id: string;
  product_name: string;
  validity_id: string;
  validity_label: string;
  days: number | null;
  cost_cents: number;
  status: LicenseStatus;
  hwid: string | null;
  created_at: Date | string;
  activated_at: Date | string | null;
};

export type RequestRow = {
  id: string;
  key_id: string;
  requested_by: string;
  requested_at: Date | string;
  resolved_at: Date | string | null;
  key: string;
  product_name: string;
  validity_label: string;
  status: ActivationRequestStatus;
};

type LogRow = {
  id: string;
  action: string;
  detail: string;
  amount_cents: number | null;
  created_at: Date | string;
};

export type PaymentRow = {
  id: string;
  user_id: string;
  username: string;
  user_email: string;
  amount_paise: number;
  credit_cents: number;
  txn_id: string;
  proof_image: string;
  status: PaymentStatus;
  requested_at: Date | string;
  resolved_at: Date | string | null;
};

export type AdminUserRow = {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  created_at: Date | string;
};

export const PAYMENT_SELECT = `
  p.id, p.user_id, u.username, u.email AS user_email, p.amount_paise,
  p.credit_cents, p.txn_id, p.proof_image, p.status, p.requested_at,
  p.resolved_at
`;

export const KEY_SELECT = `
  k.id, k.owner_id, k.key_value AS key, k.product_id, k.product_name,
  k.validity_id, k.validity_label, k.days, k.cost_cents, k.status, k.hwid,
  k.created_at, k.activated_at
`;

export const REQUEST_SELECT = `
  r.id, r.key_id, r.requested_by, r.requested_at, r.resolved_at,
  k.key_value AS key, k.product_name, k.validity_label, r.status
`;

export function mapKey(row: KeyRow): LicenseKeyRecord {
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
    activatedAtIso: row.activated_at
      ? new Date(row.activated_at).toISOString()
      : null,
  };
}

export function mapRequest(row: RequestRow): ActivationRequest {
  return {
    id: row.id,
    keyId: row.key_id,
    key: row.key,
    productName: row.product_name,
    validityLabel: row.validity_label,
    status: row.status,
    requestedAtIso: new Date(row.requested_at).toISOString(),
    resolvedAtIso: row.resolved_at
      ? new Date(row.resolved_at).toISOString()
      : null,
  };
}

export function mapPayment(
  row: PaymentRow,
  includeProof: boolean
): PaymentRequest {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    userEmail: row.user_email,
    amountPaise: row.amount_paise,
    creditCents: row.credit_cents,
    txnId: row.txn_id,
    proofImage: includeProof ? row.proof_image : '',
    status: row.status,
    requestedAtIso: new Date(row.requested_at).toISOString(),
    resolvedAtIso: row.resolved_at
      ? new Date(row.resolved_at).toISOString()
      : null,
  };
}

export async function addLog(
  client: DbClient,
  userId: string,
  actorId: string | null,
  action: string,
  detail: string,
  amountCents: number | null
): Promise<void> {
  await client.query(
    `INSERT INTO activity_logs (user_id, actor_id, action, detail, amount_cents)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      userId,
      actorId,
      action.slice(0, 80),
      detail.slice(0, 500),
      amountCents,
    ]
  );
}

/** Adds a log to the owner's feed and to the admin's feed when they differ. */
export async function addLogForOwnerAndAdmin(
  client: DbClient,
  ownerId: string,
  actor: PublicUser,
  action: string,
  detail: string,
  amountCents: number | null
): Promise<void> {
  await addLog(client, ownerId, actor.id, action, detail, amountCents);
  if (actor.id !== ownerId) {
    await addLog(client, actor.id, actor.id, action, detail, amountCents);
  }
}

export async function buildState(user: PublicUser): Promise<PlatformState> {
  const [settings, walletResult, keysResult, requestsResult, paymentsResult, logsResult] =
    await Promise.all([
      getSettings(),
      pool.query<{ balance_cents: number }>(
        'SELECT balance_cents FROM wallets WHERE user_id = $1',
        [user.id]
      ),
      pool.query<KeyRow>(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         WHERE k.owner_id = $1
         ORDER BY k.created_at DESC, k.id DESC
         LIMIT 1000`,
        [user.id]
      ),
      pool.query<RequestRow>(
        `SELECT ${REQUEST_SELECT}
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         WHERE k.owner_id = $1 OR r.requested_by = $1
         ORDER BY r.requested_at DESC
         LIMIT 1000`,
        [user.id]
      ),
      pool.query<PaymentRow>(
        `SELECT ${PAYMENT_SELECT}
         FROM payment_requests p
         JOIN users u ON u.id = p.user_id
         WHERE p.user_id = $1
         ORDER BY p.requested_at DESC, p.id DESC
         LIMIT 100`,
        [user.id]
      ),
      pool.query<LogRow>(
        `SELECT id, action, detail, amount_cents, created_at
         FROM activity_logs
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 200`,
        [user.id]
      ),
    ]);

  const logs: ActivityLogItem[] = logsResult.rows.map((row) => ({
    id: `log_${row.id}`,
    action: row.action,
    detail: row.detail,
    amountCents: row.amount_cents,
    timestampIso: new Date(row.created_at).toISOString(),
  }));

  const state: PlatformState = {
    version: 1,
    username: user.username,
    balanceCents: walletResult.rows[0]?.balance_cents ?? 0,
    keys: keysResult.rows.map(mapKey),
    requests: requestsResult.rows.map(mapRequest),
    // A user never gets another user's payment proof image.
    payments: paymentsResult.rows.map((row) => mapPayment(row, false)),
    paytm: settings,
    logs,
  };

  if (user.role === 'admin') {
    const [allKeys, allRequests, allPayments, allUsers] = await Promise.all([
      pool.query<KeyRow>(
        `SELECT ${KEY_SELECT}
         FROM license_keys k
         ORDER BY k.created_at DESC, k.id DESC
         LIMIT 2000`
      ),
      pool.query<RequestRow>(
        `SELECT ${REQUEST_SELECT}
         FROM activation_requests r
         JOIN license_keys k ON k.id = r.key_id
         ORDER BY r.requested_at DESC
         LIMIT 2000`
      ),
      pool.query<PaymentRow>(
        `SELECT ${PAYMENT_SELECT}
         FROM payment_requests p
         JOIN users u ON u.id = p.user_id
         ORDER BY p.requested_at DESC, p.id DESC
         LIMIT 500`
      ),
      pool.query<AdminUserRow>(
        `SELECT id, username, email, role, created_at
         FROM users
         ORDER BY created_at ASC`
      ),
    ]);

    const users: AdminUserItem[] = allUsers.rows.map((row) => ({
      id: row.id,
      username: row.username,
      email: row.email,
      role: row.role,
      createdAtIso: new Date(row.created_at).toISOString(),
    }));

    state.adminOverview = {
      keys: allKeys.rows.map(mapKey),
      requests: allRequests.rows.map(mapRequest),
      payments: allPayments.rows.map((row) => mapPayment(row, true)),
      users,
    };
  }

  return state;
}
