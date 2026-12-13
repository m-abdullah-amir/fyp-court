// Shared by the verdict sheet, the summary text and the history pages.

/** The five marking-sheet rows, in order (labels match the server's rubric). */
export const CATEGORIES = [
  { key: 'originality', label: 'Originality' },
  { key: 'relevance', label: 'Problem relevance' },
  { key: 'technical', label: 'Technical depth' },
  { key: 'feasibility', label: 'Feasibility' },
  { key: 'scope', label: 'Scope and evaluation' },
];

export const IMPACT_LABELS = { high: 'High impact', medium: 'Medium impact', low: 'Low impact' };

/** The last sentence of a speech (with the one before it when the last is very short). */
export function lastSentence(text = '') {
  const clean = String(text).trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  const sentences = (clean.match(/[^.!?]+(?:[.!?]+["'”’)]*|$)/g) ?? [clean])
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  if (!sentences.length) return clean;
  let last = sentences.at(-1);
  if (last.length < 25 && sentences.length > 1) last = `${sentences.at(-2)} ${last}`;
  return last;
}

/** Sentences of a summary. A full stop only ends a sentence before a space and a capital or digit
 * (so "4.5" stays whole). */
function sentencesOf(text) {
  const out = [];
  const end = /[.!?]+["'”’)\]]*(?=\s+["'“‘(]?[A-Z0-9]|\s*$)/g;
  let from = 0;
  let match;
  while ((match = end.exec(text))) {
    out.push(text.slice(from, match.index + match[0].length).trim());
    from = match.index + match[0].length;
  }
  const rest = text.slice(from).trim();
  if (rest) out.push(rest);
  return out.filter(Boolean);
}

// The score is saved for the count-up on the sheet, so Titan's line never says it.
const SCORE_MENTION = /\b\d{1,3}\s*(?:\/|out of)\s*100\b|\b\d{1,3}\s*(?:points?|marks?)\b|\bscor(?:e|es|ed|ing)\b[^.]*\b\d{1,3}\b/i;
export const JUDGE_LINE_MAX_WORDS = 60;

/**
 * What Titan says before the verdict sheet: the first two or three sentences of his summary, at
 * most about 60 words, leaving out any sentence that gives the score away. With no summary:
 * "The panel has spoken. My verdict: <label>."
 */
export function judgeLine(verdict) {
  const summary = String(verdict?.summary ?? '').replace(/\s+/g, ' ').trim();
  const sentences = sentencesOf(summary).filter((s) => !SCORE_MENTION.test(s));
  const picked = [];
  let words = 0;
  for (const sentence of sentences.slice(0, 3)) {
    const n = sentence.split(' ').length;
    if (picked.length && words + n > JUDGE_LINE_MAX_WORDS) break;
    picked.push(sentence);
    words += n;
  }
  if (!picked.length) {
    const label = verdict?.fypLabel ? `My verdict: ${verdict.fypLabel}.` : 'My verdict is below.';
    return `The panel has spoken. ${label}`;
  }
  const line = picked.join(' ');
  // One very long sentence: cut it at about 60 words.
  if (words > JUDGE_LINE_MAX_WORDS + 8) {
    return `${line.split(' ').slice(0, JUDGE_LINE_MAX_WORDS).join(' ').replace(/[,;:.]+$/, '')}…`;
  }
  return line;
}

/**
 * "Where the panel landed": each panelist's closing line from round 2 (the rebuttals).
 * `messages`: [{ round, agentKey, text | content }]. Panelists with no round-2 speech are skipped.
 */
export function panelLanded(messages = []) {
  return ['advocate', 'skeptic', 'engineer']
    .map((key) => {
      const m = messages.find((x) => x.round === 2 && x.agentKey === key);
      const text = lastSentence(m?.text ?? m?.content ?? '');
      return text ? { key, text } : null;
    })
    .filter(Boolean);
}

/** "+12 since your last run" */
export function deltaLine(from, to) {
  if (from == null || to == null) return null;
  const diff = to - from;
  if (diff === 0) return 'Same score as your last run';
  return `${diff > 0 ? '+' : ''}${diff} since your last run`;
}
