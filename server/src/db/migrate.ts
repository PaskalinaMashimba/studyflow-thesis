import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations(): Promise<void> {
  const candidates = [
    path.join(__dirname, 'schema.sql'),
    path.resolve(__dirname, '../../src/db/schema.sql'),
  ];
  let sql = '';
  for (const candidate of candidates) {
    try {
      sql = await fs.readFile(candidate, 'utf-8');
      break;
    } catch {
      // try next path
    }
  }
  if (!sql) {
    throw new Error(`Could not locate schema.sql in ${candidates.join(', ')}`);
  }
  await pool.query(sql);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  runMigrations()
    .then(async () => {
      console.log('[DB] Migrations applied successfully.');
      await pool.end();
    })
    .catch(async (err) => {
      console.error('[DB] Migration failed:', err);
      await pool.end();
      process.exit(1);
    });
}
