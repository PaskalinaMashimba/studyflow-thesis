import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import { env } from '../config/env.js';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl:
    env.NODE_ENV === 'production' && !env.DATABASE_URL.includes('localhost')
      ? { rejectUnauthorized: false }
      : false,
});

pool.on('error', (err) => {
  console.error('[DB] Unexpected idle client error:', err.message);
});

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

export async function checkDbHealth(): Promise<{ ok: boolean; latencyMs: number }> {
  const start = performance.now();
  await pool.query('SELECT 1');
  return { ok: true, latencyMs: Math.round((performance.now() - start) * 100) / 100 };
}
