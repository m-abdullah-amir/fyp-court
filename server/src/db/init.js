// npm run db:init — creates the tables (idempotent: safe to run again).
import { readFile } from 'node:fs/promises';
import { pool } from './pool.js';

const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');

try {
  await pool.query(sql);
  const { rows } = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1) ORDER BY 1",
    [['users', 'debates', 'messages', 'verdicts', 'provider_usage', 'deleted_usage']],
  );
  console.log(`[db:init] Schema ready. Tables: ${rows.map((r) => r.table_name).join(', ')}`);
} catch (err) {
  if (err.code === '28P01') {
    console.error('[db:init] Database password rejected (28P01). Update DATABASE_URL in server/.env (a fresh reset can take a minute to reach the pooler).');
  } else {
    console.error(`[db:init] Failed: ${err.code ?? ''} ${err.message}`);
  }
  process.exitCode = 1;
} finally {
  await pool.end();
}
