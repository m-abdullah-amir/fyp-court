// SQL for debates. Every query is parameterised and scoped by user_id, so a user can never
// read, link to or delete someone else's debate.
import { query } from '../db/pool.js';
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
    `INSERT INTO debates (user_id, parent_debate_id, title, problem, target_users, tech_stack, domain)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [userId, parentDebateId, idea.title, idea.problem, idea.targetUsers, idea.techStack, idea.domain],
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

/** History list with search, status filter, sort and offset pagination. */
export async function listDebates(userId, { q, status, sort, limit, offset }) {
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
  const order = sort === 'score' ? 'd.total_score DESC NULLS LAST, d.created_at DESC' : 'd.created_at DESC';
  params.push(limit + 1, offset); // one extra row tells us whether there is a next page

  const { rows } = await query(
    `SELECT d.id, d.title, d.domain, d.total_score, d.status, d.created_at, d.parent_debate_id,
            v.fyp_label, v.provider AS judge_provider,
            ARRAY(SELECT DISTINCT m.provider FROM messages m WHERE m.debate_id = d.id) AS providers
     FROM debates d
     LEFT JOIN verdicts v ON v.debate_id = d.id
     WHERE ${where.join(' AND ')}
     ORDER BY ${order}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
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
  return { items, hasMore: rows.length > limit };
}

/** Full debate for the detail page, or null if it does not exist or is not the user's. */
export async function getDebate(userId, debateId) {
  const { rows } = await query(
    `SELECT id, title, problem, target_users, tech_stack, domain, status, total_score,
            created_at, completed_at, parent_debate_id
     FROM debates WHERE id = $1 AND user_id = $2`,
    [debateId, userId],
  );
  const d = rows[0];
  if (!d) return null;

  const [messages, verdict, parent] = await Promise.all([
    query(
      `SELECT round, seq, agent_key, provider, model, content, created_at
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
      createdAt: m.created_at,
    })),
    verdict: verdictFromRow(verdict.rows[0]),
    parent,
  };
}

/** Returns 'deleted', 'running' (can't delete a live debate) or 'not_found'. */
export async function deleteDebate(userId, debateId) {
  const { rows } = await query(
    `DELETE FROM debates WHERE id = $1 AND user_id = $2 AND status <> 'running' RETURNING id`,
    [debateId, userId],
  );
  if (rows.length) return 'deleted';
  const { rows: still } = await query(`SELECT status FROM debates WHERE id = $1 AND user_id = $2`, [debateId, userId]);
  return still.length ? 'running' : 'not_found';
}
