// Daily limits, stored in Postgres (serverless instances share no memory).
import { query, UTC_TODAY } from '../db/pool.js';
import { env } from '../config/env.js';
import { PROVIDERS } from './providers.js';

/**
 * Atomically reserves one call on a provider's daily cap (UTC day).
 * Returns true if the call may go ahead (and has been counted), false if the cap is reached.
 * The WHERE clause on the upsert means the counter only increments while it is below the cap,
 * so two parallel debates can never both take the last slot.
 */
export async function reserveProviderCall(provider) {
  const cap = PROVIDERS[provider]?.cap ?? 0;
  if (cap <= 0) return false;
  const { rows } = await query(
    `INSERT INTO provider_usage (day, provider, calls) VALUES (${UTC_TODAY}, $1, 1)
     ON CONFLICT (day, provider) DO UPDATE SET calls = provider_usage.calls + 1
     WHERE provider_usage.calls < $2
     RETURNING calls`,
    [provider, cap],
  );
  return rows.length > 0;
}

/** Plain counter increment, used by the provider check script. */
export async function countProviderCall(provider) {
  await query(
    `INSERT INTO provider_usage (day, provider, calls) VALUES (${UTC_TODAY}, $1, 1)
     ON CONFLICT (day, provider) DO UPDATE SET calls = provider_usage.calls + 1`,
    [provider],
  );
}

export async function getProviderUsageToday() {
  const { rows } = await query(`SELECT provider, calls FROM provider_usage WHERE day = ${UTC_TODAY}`);
  return Object.fromEntries(rows.map((r) => [r.provider, r.calls]));
}

/** Next UTC midnight, when daily limits reset. */
export function nextUtcMidnight() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toISOString();
}

/**
 * Debates this user started today (UTC). Not counted: failed debates (every AI provider failed,
 * so the user got nothing) and mock debates (they use no AI quota).
 */
export async function getUserUsage(userId) {
  // In mock mode every new debate is a mock one, so only count debates that really used AI.
  const realOnly = env.MOCK_AI
    ? `AND EXISTS (SELECT 1 FROM messages m WHERE m.debate_id = d.id AND m.provider <> 'mock')`
    : `AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.debate_id = d.id AND m.provider = 'mock')`;
  const { rows } = await query(
    `SELECT count(*)::int AS used FROM debates d
     WHERE d.user_id = $1 AND d.status <> 'failed'
       AND d.created_at >= (${UTC_TODAY})::timestamp AT TIME ZONE 'utc'
       ${realOnly}`,
    [userId],
  );
  return { usedToday: rows[0].used, limit: env.DAILY_DEBATE_LIMIT, resetsAt: nextUtcMidnight(), mock: env.MOCK_AI };
}
