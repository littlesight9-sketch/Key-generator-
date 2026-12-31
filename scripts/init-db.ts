import { initSchema, pool } from '../server/db';

async function main(): Promise<void> {
  await initSchema();
  const result = await pool.query<{ count: string }>(
    `SELECT count(*)::text AS count
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name = ANY($1::text[])`,
    [
      [
        'users',
        'wallets',
        'sessions',
        'license_keys',
        'activation_requests',
        'activity_logs',
        'login_attempts',
        'payment_requests',
        'app_settings',
      ],
    ]
  );
  console.log(
    `Database schema is ready (${result.rows[0]?.count ?? '0'} tables).`
  );
  console.log(
    'The API server creates the first admin account from SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.'
  );
}

main()
  .catch((error: unknown) => {
    console.error(
      'Database init failed:',
      error instanceof Error ? error.message : error
    );
    process.exitCode = 1;
  })
  .finally(() => {
    void pool.end();
  });
