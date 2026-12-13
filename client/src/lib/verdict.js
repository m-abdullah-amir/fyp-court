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
