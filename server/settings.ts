import { config, DEFAULT_INR_PER_100_CREDITS } from './config';
import { pool, type DbClient } from './db';

export type PlatformSettings = {
  upiId: string;
  payeeName: string;
  // Price in INR for 100 wallet credits.
  inrPer100Credits: number;
};

export const UPI_PATTERN = /^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$/;

const SETTING_KEYS = {
  upiId: 'paytm_upi_id',
  payeeName: 'paytm_payee_name',
  inrPer100Credits: 'inr_per_100_credits',
} as const;

function parseRate(raw: string | undefined): number {
  const parsed = Number.parseFloat(raw ?? '');
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100000) {
    return DEFAULT_INR_PER_100_CREDITS;
  }
  return Math.round(parsed * 100) / 100;
}

/** Adds default rows once. Later admin changes are kept. */
export async function ensureDefaultSettings(): Promise<void> {
  await pool.query(
    `INSERT INTO app_settings (key, value) VALUES ($1, $2), ($3, $4), ($5, $6)
     ON CONFLICT (key) DO NOTHING`,
    [
      SETTING_KEYS.upiId,
      config.paytmUpiId,
      SETTING_KEYS.payeeName,
      config.paytmPayeeName,
      SETTING_KEYS.inrPer100Credits,
      String(DEFAULT_INR_PER_100_CREDITS),
    ]
  );
}

export async function getSettings(): Promise<PlatformSettings> {
  const { rows } = await pool.query<{ key: string; value: string }>(
    'SELECT key, value FROM app_settings WHERE key = ANY($1::text[])',
    [Object.values(SETTING_KEYS)]
  );
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const upiId = (map.get(SETTING_KEYS.upiId) ?? '').trim() || config.paytmUpiId;
  const payeeName =
    (map.get(SETTING_KEYS.payeeName) ?? '').trim() || config.paytmPayeeName;
  return {
    upiId,
    payeeName,
    inrPer100Credits: parseRate(map.get(SETTING_KEYS.inrPer100Credits)),
  };
}

export async function saveSettings(
  client: Pick<DbClient, 'query'>,
  settings: PlatformSettings
): Promise<void> {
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
      String(settings.inrPer100Credits),
    ]
  );
}
