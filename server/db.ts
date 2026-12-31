import path from 'node:path';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from './config';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 15_000,
});

pool.on('error', (error) => {
  console.error('[db] Idle client error:', error.message);
});

export type DbClient = pg.PoolClient;

export async function withTransaction<T>(
  work: (client: DbClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function initSchema(): Promise<void> {
  const schemaPath = path.join(process.cwd(), 'server', 'schema.sql');
  const sql = await readFile(schemaPath, 'utf8');
  await pool.query(sql);
}
