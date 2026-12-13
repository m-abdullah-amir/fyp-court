// Turns the judge's raw answer into a trusted verdict (Section 8.3):
// extract the JSON, validate it with zod, clamp every score, compute the total and label ourselves.
import { z } from 'zod';
import { query } from '../db/pool.js';

export const CATEGORY_MAX = { originality: 20, relevance: 20, technical: 25, feasibility: 20, scope: 15 };
export const CATEGORY_KEYS = Object.keys(CATEGORY_MAX);

export function fypLabel(total) {
  if (total >= 80) return 'Excellent FYP';
  if (total >= 65) return 'Solid FYP';
  if (total >= 45) return 'Promising with changes';
  return 'Needs rework';
}

const text = (min, max) => z.coerce.string().trim().min(min).transform((s) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s));
// Lists: the prompt asks for 3 to 5 items; we accept 2+ and keep at most 6 so a chatty model can't flood the UI.
const list = (min) => z.array(text(3, 400)).min(min).transform((items) => items.slice(0, 6));
const category = z.object({
  score: z.coerce.number().refine(Number.isFinite, 'score must be a number'),
  reason: text(0, 240).catch(''),
});
const IMPACT_ORDER = { high: 0, medium: 1, low: 2 };

const verdictSchema = z.object({
  advantages: list(2),
  disadvantages: list(2),
  whyConsider: list(1),
  whyNotConsider: list(1),
  improvements: z
    .array(
      z.object({
        title: text(2, 120),
        detail: text(0, 400).catch(''),
        impact: z.string().trim().toLowerCase().pipe(z.enum(['high', 'medium', 'low'])).catch('medium'),
      }),
    )
    .min(2),
  categoryScores: z.object(Object.fromEntries(CATEGORY_KEYS.map((k) => [k, category]))),
  summary: text(10, 900),
  // Titan's rulings on the evidence wall. Optional: services/evidence.js fills in any that are missing.
  rulings: z.unknown().optional(),
});

/** Models sometimes wrap JSON in prose or ```json fences: take the outermost { ... }. */
function extractJson(raw) {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('no JSON object found');
  return JSON.parse(raw.slice(start, end + 1));
}

/**
 * Parses and normalises a verdict. Throws (with a short, safe message) if it is unusable,
 * so the caller can retry or fall back to another provider.
 */
export function parseVerdict(raw) {
  const parsed = verdictSchema.safeParse(extractJson(String(raw ?? '')));
  if (!parsed.success) throw new Error(`invalid verdict shape (${parsed.error.issues[0]?.path.join('.') || 'root'})`);
  return normaliseVerdict(parsed.data);
}

/** Clamps scores, computes total and label, sorts improvements. Also used by mock mode and the seed. */
export function normaliseVerdict(v) {
  const categoryScores = {};
  let totalScore = 0;
  for (const key of CATEGORY_KEYS) {
    const max = CATEGORY_MAX[key];
    const score = Math.min(max, Math.max(0, Math.round(Number(v.categoryScores[key].score) || 0)));
    categoryScores[key] = { score, max, reason: v.categoryScores[key].reason ?? '' };
    totalScore += score;
  }
  const improvements = v.improvements
    .map((imp, i) => ({ ...imp, i }))
    .sort((a, b) => IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact] || a.i - b.i)
    .slice(0, 6)
    .map(({ title, detail, impact }) => ({ title, detail, impact }));

  return {
    advantages: v.advantages,
    disadvantages: v.disadvantages,
    whyConsider: v.whyConsider,
    whyNotConsider: v.whyNotConsider,
    improvements,
    categoryScores,
    summary: v.summary,
    rulings: v.rulings ?? [], // raw here; the orchestrator matches them to the exhibits (buildRulings)
    totalScore, // computed here, never taken from the model
    fypLabel: fypLabel(totalScore),
  };
}

/** Saves the verdict and completes the debate in one atomic statement. Returns the API payload. */
export async function saveVerdict(debateId, v, { provider, model }) {
  const { rows } = await query(
    `WITH saved AS (
       INSERT INTO verdicts (debate_id, advantages, disadvantages, why_consider, why_not, improvements,
                             category_scores, summary, fyp_label, total_score, provider, model, rulings)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING created_at
     ), done AS (
       UPDATE debates SET status = 'completed', total_score = $10, completed_at = now() WHERE id = $1
     )
     SELECT created_at FROM saved`,
    [
      debateId,
      JSON.stringify(v.advantages),
      JSON.stringify(v.disadvantages),
      JSON.stringify(v.whyConsider),
      JSON.stringify(v.whyNotConsider),
      JSON.stringify(v.improvements),
      JSON.stringify(v.categoryScores),
      v.summary,
      v.fypLabel,
      v.totalScore,
      provider,
      model,
      JSON.stringify(v.rulings ?? []),
    ],
  );
  return { debateId, ...v, provider, model, createdAt: rows[0].created_at };
}

/** DB row -> the same payload shape the `verdict` SSE event uses. */
export function verdictFromRow(row) {
  if (!row) return null;
  return {
    debateId: row.debate_id,
    advantages: row.advantages,
    disadvantages: row.disadvantages,
    whyConsider: row.why_consider,
    whyNotConsider: row.why_not,
    improvements: row.improvements,
    categoryScores: row.category_scores,
    summary: row.summary,
    rulings: row.rulings ?? [],
    totalScore: row.total_score,
    fypLabel: row.fyp_label,
    provider: row.provider,
    model: row.model,
    createdAt: row.created_at,
  };
}
