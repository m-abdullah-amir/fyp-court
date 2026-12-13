// SQL for debates. Every query is parameterised and scoped by user_id, so a user can never
// read, link to or delete someone else's debate.
import { query, UTC_TODAY } from '../db/pool.js';
import { countsTowardLimitSql } from './usage.js';
import { verdictFromRow } from './verdict.js';

// The whole debate has a 150 s budget; anything still "running" well after that was cut off
// (server restart, crashed function) and is shown as interrupted.
const STALE_AFTER = "interval '4 minutes'";

export async function expireStaleDebates(userId) {
  await query(
    `UPDATE debates SET status = 'interrupted', completed_at = now()
     WHERE user_id = $1 AND status = 'running' AND created_at < now() - ${STALE_AFTER}`,
    [userId],
  );
}

/** Local dev only: after a server restart nothing can still be running. */
export async function expireAllRunningDebates() {
  const { rowCount } = await query(`UPDATE debates SET status = 'interrupted', completed_at = now() WHERE status = 'running'`);
  return rowCount;
}

/** Throws pg error 23505 if the user already has a running debate (partial unique index). */
export async function insertDebate(userId, idea, parentDebateId) {
  const { rows } = await query(
    `INSERT INTO debates (user_id, parent_debate_id, title, problem, target_users, tech_stack, domain,
                          document_name, document_brief)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      userId, parentDebateId, idea.title, idea.problem, idea.targetUsers, idea.techStack, idea.domain,
      idea.document?.name ?? null, idea.document?.brief ?? null,
    ],
  );
  return rows[0].id;
}

export async function setDebateStatus(debateId, status) {
  await query(`UPDATE debates SET status = $2, completed_at = now() WHERE id = $1 AND status = 'running'`, [debateId, status]);
}

/** { id, totalScore } of one of the user's own debates, or null. */
export async function findOwnDebateScore(userId, debateId) {
  if (!debateId) return null;
  const { rows } = await query(`SELECT id, total_score FROM debates WHERE id = $1 AND user_id = $2`, [debateId, userId]);
  return rows[0] ? { id: rows[0].id, totalScore: rows[0].total_score } : null;
}

// Escape LIKE wildcards so a search for "100%" means the literal text.
const likePattern = (q) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * History list: search, status filter and sort, one page at a time. Keyset pagination: `after` is
 * the sort key of the last item the client has ({ s: score, t: created_at text, i: id }), so
 * deleting a card never shifts the next page (an offset would skip one debate).
 * Returns the next page's key, or null on the last page.
 */
export async function listDebates(userId, { q, status, sort, limit, after }) {
  const params = [userId];
  const where = ['d.user_id = $1'];
  if (q) {
    params.push(likePattern(q));
    where.push(`(d.title ILIKE $${params.length} OR d.domain ILIKE $${params.length} OR d.tech_stack ILIKE $${params.length})`);
  }
  if (status && status !== 'all') {
    params.push(status);
    where.push(`d.status = $${params.length}`);
  }
  const byScore = sort === 'score';
  if (after) {
    params.push(after.t, after.i);
    const [t, i] = [params.length - 1, params.length];
    if (byScore) {
      params.push(after.s);
      where.push(`(COALESCE(d.total_score, -1), d.created_at, d.id) < ($${params.length}::int, $${t}::timestamptz, $${i}::uuid)`);
    } else {
      where.push(`(d.created_at, d.id) < ($${t}::timestamptz, $${i}::uuid)`);
    }
  }
  const order = `${byScore ? 'COALESCE(d.total_score, -1) DESC, ' : ''}d.created_at DESC, d.id DESC`;
  params.push(limit + 1); // one extra row tells us whether there is a next page

  const { rows } = await query(
    `SELECT d.id, d.title, d.domain, d.total_score, d.status, d.created_at, d.created_at::text AS created_key,
            d.parent_debate_id,
            v.fyp_label, v.provider AS judge_provider,
            ARRAY(SELECT DISTINCT m.provider FROM messages m WHERE m.debate_id = d.id) AS providers
     FROM debates d
     LEFT JOIN verdicts v ON v.debate_id = d.id
     WHERE ${where.join(' AND ')}
     ORDER BY ${order}
     LIMIT $${params.length}`,
    params,
  );

  const items = rows.slice(0, limit).map((r) => ({
    id: r.id,
    title: r.title,
    domain: r.domain,
    totalScore: r.total_score,
    status: r.status,
    createdAt: r.created_at,
    fypLabel: r.fyp_label,
    parentDebateId: r.parent_debate_id,
    providers: [...new Set([...r.providers, r.judge_provider].filter(Boolean))].sort(),
  }));
  const last = rows.length > limit ? rows[limit - 1] : null;
  const nextKey = last && { s: last.total_score ?? -1, t: last.created_key, i: last.id };
  return { items, nextKey };
}

/** Full debate for the detail page, or null if it does not exist or is not the user's. */
export async function getDebate(userId, debateId) {
  const { rows } = await query(
    `SELECT id, title, problem, target_users, tech_stack, domain, document_name, document_brief,
            status, total_score, created_at, completed_at, parent_debate_id
     FROM debates WHERE id = $1 AND user_id = $2`,
    [debateId, userId],
  );
  const d = rows[0];
  if (!d) return null;

  const [messages, verdict, parent] = await Promise.all([
    query(
      `SELECT round, seq, agent_key, provider, model, content, evidence, created_at
       FROM messages WHERE debate_id = $1 ORDER BY seq`,
      [debateId],
    ),
    query(`SELECT * FROM verdicts WHERE debate_id = $1`, [debateId]),
    findOwnDebateScore(userId, d.parent_debate_id),
  ]);

  return {
    debate: {
      id: d.id,
      title: d.title,
      problem: d.problem,
      targetUsers: d.target_users,
      techStack: d.tech_stack,
      domain: d.domain,
      document: d.document_name ? { name: d.document_name, brief: d.document_brief ?? '' } : null,
      status: d.status,
      totalScore: d.total_score,
      createdAt: d.created_at,
      completedAt: d.completed_at,
      parentDebateId: d.parent_debate_id,
    },
    messages: messages.rows.map((m) => ({
      round: m.round,
      seq: m.seq,
      agentKey: m.agent_key,
      provider: m.provider,
      model: m.model,
      content: m.content,
      evidence: m.evidence ?? null,
      createdAt: m.created_at,
    })),
    verdict: verdictFromRow(verdict.rows[0]),
    parent,
  };
}

/** Returns 'deleted', 'running' (can't delete a live debate) or 'not_found'. */
export async function deleteDebate(userId, debateId) {
  // One statement: delete the debate and, if it counted toward today's limit, remember that it did.
  const { rows } = await query(
    `WITH target AS (
       SELECT d.id, d.status, ${countsTowardLimitSql('d')} AS counted
       FROM debates d WHERE d.id = $1 AND d.user_id = $2
     ), removed AS (
       DELETE FROM debates d USING target t
       WHERE d.id = t.id AND t.status <> 'running'
       RETURNING d.id
     ), tally AS (
       INSERT INTO deleted_usage (user_id, day, debates)
       SELECT $2, ${UTC_TODAY}, 1 FROM target t WHERE t.counted AND EXISTS (SELECT 1 FROM removed)
       ON CONFLICT (user_id, day) DO UPDATE SET debates = deleted_usage.debates + 1
     )
     SELECT t.status, EXISTS (SELECT 1 FROM removed) AS deleted FROM target t`,
    [debateId, userId],
  );
  if (!rows.length) return 'not_found';
  return rows[0].deleted ? 'deleted' : 'running';
}
