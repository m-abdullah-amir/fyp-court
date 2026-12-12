// npm run db:seed — creates the demo account and finished sample debates (the first two
// example ideas), so History is never empty during a presentation. Safe to run again.
import bcrypt from 'bcryptjs';
import { pool } from './pool.js';
import { EXAMPLES } from '../data/examples.js';
import { TURNS } from '../prompts/agents.js';
import { MOCK_MODEL, MOCK_PROVIDER, mockAgentText, mockVerdict } from '../services/mock.js';

const DEMO = { name: 'Demo Student', email: 'demo@fypdebate.dev', password: 'Demo@12345' };

async function seedDebate(client, userId, idea, daysAgo) {
  const existing = await client.query('SELECT id FROM debates WHERE user_id = $1 AND title = $2', [userId, idea.title]);
  if (existing.rows.length) return false;

  const verdict = await mockVerdict(idea, { instant: true });
  const createdAt = `now() - interval '${Number(daysAgo)} days'`;
  const { rows } = await client.query(
    `INSERT INTO debates (user_id, title, problem, target_users, tech_stack, domain, status, total_score, created_at, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'completed', $7, ${createdAt}, ${createdAt} + interval '70 seconds')
     RETURNING id`,
    [userId, idea.title, idea.problem, idea.targetUsers, idea.techStack, idea.domain, verdict.totalScore],
  );
  const debateId = rows[0].id;

  for (const turn of TURNS) {
    await client.query(
      `INSERT INTO messages (debate_id, round, seq, agent_key, provider, model, content, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, ${createdAt} + make_interval(secs => $3 * 10))`,
      [debateId, turn.round, turn.seq, turn.agentKey, MOCK_PROVIDER, MOCK_MODEL, mockAgentText(idea, turn.seq)],
    );
  }

  await client.query(
    `INSERT INTO verdicts (debate_id, advantages, disadvantages, why_consider, why_not, improvements,
                           category_scores, summary, fyp_label, total_score, provider, model, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, ${createdAt} + interval '70 seconds')`,
    [
      debateId,
      JSON.stringify(verdict.advantages),
      JSON.stringify(verdict.disadvantages),
      JSON.stringify(verdict.whyConsider),
      JSON.stringify(verdict.whyNotConsider),
      JSON.stringify(verdict.improvements),
      JSON.stringify(verdict.categoryScores),
      verdict.summary,
      verdict.fypLabel,
      verdict.totalScore,
      MOCK_PROVIDER,
      MOCK_MODEL,
    ],
  );
  return verdict.totalScore;
}

const client = await pool.connect();
try {
  await client.query('BEGIN');
  const hash = await bcrypt.hash(DEMO.password, 10);
  // Upsert, so the documented demo password always works even if someone changed it.
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [DEMO.name, DEMO.email, hash],
  );
  const userId = rows[0].id;

  const results = [];
  for (const [i, idea] of EXAMPLES.slice(0, 2).entries()) {
    const score = await seedDebate(client, userId, idea, i + 1);
    results.push(`${idea.title}: ${score === false ? 'already there' : `added (score ${score})`}`);
  }
  await client.query('COMMIT');

  console.log(`[db:seed] Demo account ready: ${DEMO.email} / ${DEMO.password}`);
  results.forEach((line) => console.log(`[db:seed]   ${line}`));
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  if (err.code === '28P01') {
    console.error('[db:seed] Database password rejected (28P01). Update DATABASE_URL in server/.env (a fresh reset can take a minute to reach the pooler).');
  } else {
    console.error(`[db:seed] Failed: ${err.code ?? ''} ${err.message}`);
  }
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
