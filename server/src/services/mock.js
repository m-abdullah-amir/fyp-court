// MOCK_AI=true: believable canned debates, streamed word by word, with zero API calls
// and no provider usage counting. Used for UI development and as the live-demo backup.
import { MOCK_DEBATES } from '../data/mockDebates.js';
import { CATEGORY_KEYS, CATEGORY_MAX, normaliseVerdict } from './verdict.js';
import { EXHIBIT_OF, fallbackEvidence } from './evidence.js';

export const MOCK_PROVIDER = 'mock';
export const MOCK_MODEL = 'mock-panel';

function hash(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Same idea title -> same template (so a re-run of an idea keeps its "personality"). */
export function pickTemplate(idea) {
  return MOCK_DEBATES[hash(idea.title.trim().toLowerCase()) % MOCK_DEBATES.length];
}

/** "University students" -> "university students", but keeps acronyms such as "IT staff". */
function lowerFirst(text) {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

export function fill(template, idea) {
  return template
    .replaceAll('{title}', idea.title)
    .replaceAll('{users}', lowerFirst(idea.targetUsers))
    .replaceAll('{tech}', idea.techStack || 'a standard stack such as React, Node.js and PostgreSQL')
    .replaceAll('{domain}', idea.domain);
}

/** Resolves after `ms`, or rejects straight away if the debate is aborted. */
export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error('aborted'));
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(signal.reason ?? new Error('aborted'));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

const jitter = (min, max) => min + Math.random() * (max - min);

/** The canned text for one turn (seq 1-6). */
export function mockAgentText(idea, seq) {
  return fill(pickTemplate(idea).messages[seq - 1], idea);
}

/**
 * The canned evidence for one turn: round 1 pins an exhibit, round 2 concedes and/or challenges.
 * Template entries: { exhibit: 'text' } or { concede: 'B', challenge: 'A' }.
 */
export function mockEvidence(idea, turn) {
  const entry = pickTemplate(idea).evidence?.[turn.seq - 1];
  if (!entry) return fallbackEvidence(turn);
  if (turn.round === 1) return { kind: 'exhibit', letter: EXHIBIT_OF[turn.agentKey], text: fill(entry.exhibit, idea) };
  const moves = [];
  if (entry.concede) moves.push({ type: 'concede', target: entry.concede });
  if (entry.challenge) moves.push({ type: 'challenge', target: entry.challenge });
  return { kind: 'moves', moves };
}

/** Streams text word by word with 25-60 ms jitter, like a fast real model. */
export async function* mockStream(text, signal) {
  await sleep(jitter(450, 900), signal); // "time to first token"
  const words = text.match(/\S+\s*/g) ?? [];
  for (const word of words) {
    await sleep(jitter(25, 60), signal);
    yield word;
  }
}

/**
 * A canned verdict for the idea. Scores get a small, stable per-idea variation so two ideas with the
 * same template still differ. A re-run (parentScore given) always scores a little higher than its parent,
 * which is what the demo script expects after "Improve and re-run".
 */
export async function mockVerdict(idea, { parentScore = null, signal, instant = false } = {}) {
  if (!instant) await sleep(jitter(1500, 2600), signal);
  const template = pickTemplate(idea).verdict;
  const h = hash(`${idea.title}|${idea.problem}`);

  const categoryScores = {};
  CATEGORY_KEYS.forEach((key, i) => {
    const base = template.categoryScores[key];
    const wobble = ((h >> (i * 3)) % 3) - 1; // -1, 0 or +1
    categoryScores[key] = { score: base.score + wobble, reason: fill(base.reason, idea) };
  });

  if (parentScore != null) {
    const current = CATEGORY_KEYS.reduce((sum, k) => sum + categoryScores[k].score, 0);
    let missing = Math.min(94, parentScore + 6 + Math.floor(Math.random() * 6)) - current;
    // Spread the extra points over the categories that still have room, scope and originality first.
    const order = ['scope', 'originality', 'technical', 'relevance', 'feasibility'];
    while (missing > 0 && order.some((k) => categoryScores[k].score < CATEGORY_MAX[k])) {
      for (const k of order) {
        if (missing > 0 && categoryScores[k].score < CATEGORY_MAX[k] - 1) {
          categoryScores[k].score += 1;
          missing -= 1;
        }
      }
      if (order.every((k) => categoryScores[k].score >= CATEGORY_MAX[k] - 1)) break;
    }
  }

  const list = (items) => items.map((item) => fill(item, idea));
  return normaliseVerdict({
    advantages: list(template.advantages),
    disadvantages: list(template.disadvantages),
    whyConsider: list(template.whyConsider),
    whyNotConsider: list(template.whyNotConsider),
    improvements: template.improvements.map((imp) => ({ ...imp, detail: fill(imp.detail, idea) })),
    categoryScores,
    summary: fill(template.summary, idea),
    rulings: (template.rulings ?? []).map((r) => ({ ...r, reason: fill(r.reason, idea) })),
  });
}
