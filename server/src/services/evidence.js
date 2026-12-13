// The evidence wall. Each opening speech pins one exhibit: its speaker's main point
// (A: Valeria, B: Fox, C: Jude). Each rebuttal can concede one exhibit and challenge one.
// After the debate, Titan rules on every exhibit (upheld, partly, overruled).
//
// Panelists write a short tag line before their speech, e.g. "[[EXHIBIT: No dataset yet]]" or
// "[[CHALLENGE: B | CONCEDE: A]]". The tag is taken out of the speech before anyone sees it.
// A missing or unreadable tag never fails a debate: the turn gets a sensible default instead.

export const EXHIBIT_OF = { advocate: 'A', skeptic: 'B', engineer: 'C' };
export const LETTERS = ['A', 'B', 'C'];
export const RULINGS = ['upheld', 'partly', 'overruled'];

const EXHIBIT_MAX_CHARS = 70;

// Defaults when a panelist leaves the tag out (or writes something we can't read).
const FALLBACK_EXHIBIT = {
  A: 'The case for building it',
  B: 'The biggest risk in the plan',
  C: 'How the team can build it',
};
const FALLBACK_MOVES = {
  4: [{ type: 'challenge', target: 'B' }], // Valeria answers Fox
  5: [{ type: 'challenge', target: 'A' }], // Fox presses Valeria
  6: [{ type: 'concede', target: 'B' }], // Jude's fixes answer Fox's risk
};
// Titan's ruling when he gives none for an exhibit, from how it fared in the debate.
const DEFAULT_RULING = { standing: 'upheld', contested: 'partly', shaken: 'overruled' };

// ---- Finding the tag in a streamed answer ------------------------------------------------

const DECOR = `[*_\`"']*`;
const WORD = '(?:exhibit|challenge|concede)';
// "[[EXHIBIT: ...]]" (or single brackets, with markdown decoration) on the first line.
const LEAD_BRACKET = new RegExp(`^${DECOR}\\[{1,2}\\s*(${WORD}[^\\]\\n]*)\\]{1,2}${DECOR}[ \\t]*`, 'i');
// "EXHIBIT: ..." with no brackets, as a whole first line.
const LEAD_BARE = new RegExp(`^${DECOR}(${WORD}s?\\s*:[^\\n]*)\\n`, 'i');
// A speaker label some models put first (same shape as prompts/agents.js strips).
const LABEL = /^[*_"']*\s*(?:Valeria|Fox|Jude|Titan)(?:\s*\([^)]{0,30}\))?\s*[*_]*\s*[:\-–—]\s*[*_]*\s*/i;
const NAMES = ['valeria', 'fox', 'jude', 'titan'];
/** "Val", "Valeria", "Valeria (Advocate)": the text so far could be (the start of) a speaker label. */
function startsLikeName(text) {
  const head = text.replace(/^[*_"']+/, '').toLowerCase();
  return NAMES.some((n) => (head.length < n.length ? n.startsWith(head) : head.startsWith(n)));
}
const TAG_STARTS = ['[[exhibit', '[[challenge', '[[concede', 'exhibit:', 'challenge:', 'concede:', 'exhibits:'];
// A tag at the very end instead (some models ignore "start with").
const TRAIL_BRACKET = new RegExp(`\\s*${DECOR}\\[{1,2}\\s*(${WORD}[^\\]]*)\\]{1,2}${DECOR}\\s*$`, 'i');
const TRAIL_BARE = new RegExp(`\\n\\s*${DECOR}(${WORD}s?\\s*:[^\\n]*)\\s*$`, 'i');

/**
 * Looks for a tag at the start of an answer. While streaming (`final` false) it may answer
 * { pending: true }: the text so far could still turn out to be a tag, so wait for more.
 * Otherwise { tag, start }: the tag text (or null) and where the speech itself starts.
 */
export function splitLeadTag(text, { final = false } = {}) {
  let trimmed = text.replace(/^\s+/, '');
  if (!trimmed) return final ? { tag: null, start: text.length } : { pending: true };
  // A "Valeria:" label may come first. Wait until it is complete ("Val" may still become "Valeria:").
  const label = trimmed.match(LABEL);
  if (!label && !final && startsLikeName(trimmed) && trimmed.length < 40 && !/[.!?\n]/.test(trimmed)) return { pending: true };
  if (label) trimmed = trimmed.slice(label[0].length);
  const offset = text.length - trimmed.length;
  if (!trimmed) return final ? { tag: null, start: 0 } : { pending: true };

  // A bare tag line is complete once its newline is in.
  const bare = trimmed.match(LEAD_BARE);
  if (bare) return { tag: bare[1], start: offset + bare[0].length };
  // While streaming, a bracket tag must be followed by more text: "]]" may still be arriving as "]" + "]".
  const bracket = trimmed.match(LEAD_BRACKET);
  if (bracket && (final || offset + bracket[0].length < text.length)) return { tag: bracket[1], start: offset + bracket[0].length };

  if (!final) {
    // What has arrived so far is the start of a tag ("[", "**[[EXH", "Conc"...).
    const head = trimmed.replace(/^[*_`"']+/, '').toLowerCase();
    const couldBeTag = TAG_STARTS.some((t) => t.startsWith(head));
    const open = /^[*_`"']*\[/.test(trimmed) || /^[*_`"']*(exhibit|challenge|concede)s?\s*:/i.test(trimmed);
    // Hold back until the tag closes (a line, or "]]"), but never for long.
    if ((open && !/\n/.test(trimmed) && trimmed.length < 240) || (couldBeTag && trimmed.length < 14)) return { pending: true };
  }
  return { tag: null, start: 0 };
}

/**
 * Where to stop showing streamed text: at a "[" (a tag at the end of the answer is never shown),
 * at a tag line, or at a trailing newline that might start one. -1 when everything can be shown.
 */
export function holdBackIndex(text) {
  const found = [
    text.indexOf('['),
    text.search(new RegExp(`\\n\\s*${DECOR}${WORD}s?\\s*:`, 'i')),
    text.search(/\n\s*[*_`"']*[a-z]{0,10}$/i),
  ].filter((i) => i >= 0);
  return found.length ? Math.min(...found) : -1;
}

/** Removes a tag from the end of a finished answer: { text, tag }. */
export function splitTrailTag(text) {
  const match = text.match(TRAIL_BRACKET) ?? text.match(TRAIL_BARE);
  if (!match) return { text, tag: null };
  return { text: text.slice(0, match.index).trimEnd(), tag: match[1] };
}

// ---- Reading the tag -----------------------------------------------------------------------

function cleanPoint(raw) {
  let text = String(raw)
    .replace(/[*_`"“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.;,:–—-]+$/, '');
  if (text.length > EXHIBIT_MAX_CHARS) {
    const cut = text.slice(0, EXHIBIT_MAX_CHARS);
    text = `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 20)).replace(/[\s,;:]+$/, '')}…`;
  }
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

const letterAfter = (tag, word) => {
  const m = tag.match(new RegExp(`${word}\\w*\\s*:?\\s*(?:exhibit\\s*)?([abc]|none|no|-)\\b`, 'i'));
  if (!m) return undefined; // not mentioned
  const v = m[1].toUpperCase();
  return LETTERS.includes(v) ? v : null; // null: "none"
};

/**
 * The evidence for one turn, from its tag, or null if the tag can't be used.
 *   Round 1: { kind: 'exhibit', letter, text }
 *   Round 2: { kind: 'moves', moves: [{ type: 'concede' | 'challenge', target }] } (concede first,
 *            as a rebuttal concedes a point before it pushes back)
 */
export function parseEvidence(turn, tag) {
  if (!tag) return null;
  const own = EXHIBIT_OF[turn.agentKey];
  if (turn.round === 1) {
    const m = tag.match(/exhibit\s*:?\s*(.+)/i);
    const text = m ? cleanPoint(m[1]) : '';
    return text.length >= 3 ? { kind: 'exhibit', letter: own, text } : null;
  }
  const concede = letterAfter(tag, 'concede');
  const challenge = letterAfter(tag, 'challenge');
  if (concede === undefined && challenge === undefined) return null;
  const moves = [];
  if (concede && concede !== own) moves.push({ type: 'concede', target: concede });
  if (challenge && challenge !== own) moves.push({ type: 'challenge', target: challenge });
  return { kind: 'moves', moves };
}

export function fallbackEvidence(turn) {
  if (turn.round === 1) {
    const letter = EXHIBIT_OF[turn.agentKey];
    return { kind: 'exhibit', letter, text: FALLBACK_EXHIBIT[letter], fallback: true };
  }
  return { kind: 'moves', moves: FALLBACK_MOVES[turn.seq] ?? [], fallback: true };
}

export const evidenceFor = (turn, tag) => parseEvidence(turn, tag) ?? fallbackEvidence(turn);

// ---- The wall after (part of) a debate -------------------------------------------------------

export function statusOf(marks) {
  const challenged = marks.some((m) => m.type === 'challenge');
  const conceded = marks.some((m) => m.type === 'concede');
  if (!challenged) return 'standing';
  return conceded ? 'contested' : 'shaken';
}

/**
 * The exhibits on the wall from a transcript ([{ seq, agentKey, evidence }]), with who conceded or
 * challenged each one and where it stands now.
 */
export function exhibitsFrom(transcript) {
  const exhibits = transcript
    .filter((m) => m.evidence?.kind === 'exhibit')
    .map((m) => ({ letter: m.evidence.letter, agentKey: m.agentKey, text: m.evidence.text, marks: [] }));
  const byLetter = Object.fromEntries(exhibits.map((e) => [e.letter, e]));
  for (const m of transcript) {
    if (m.evidence?.kind !== 'moves') continue;
    for (const move of m.evidence.moves) byLetter[move.target]?.marks.push({ type: move.type, by: m.agentKey, seq: m.seq });
  }
  return exhibits.map((e) => ({ ...e, status: statusOf(e.marks) }));
}

/** Titan's rulings as the model gave them: [{ exhibit, ruling, reason }], cleaned. Never throws. */
export function cleanRulings(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r) => ({
      exhibit: String(r?.exhibit ?? r?.letter ?? '').trim().replace(/^exhibit\s*/i, '').toUpperCase(),
      ruling: String(r?.ruling ?? '').trim().toLowerCase().replace(/^partly upheld$/, 'partly'),
      reason: String(r?.reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
    }))
    .filter((r) => LETTERS.includes(r.exhibit));
}

/** One ruling per exhibit on the wall, with the exhibit itself, so the verdict stands on its own. */
export function buildRulings(exhibits, raw) {
  const given = cleanRulings(raw);
  return exhibits.map((e) => {
    const r = given.find((g) => g.exhibit === e.letter);
    return {
      letter: e.letter,
      agentKey: e.agentKey,
      text: e.text,
      status: e.status,
      ruling: RULINGS.includes(r?.ruling) ? r.ruling : DEFAULT_RULING[e.status],
      reason: r?.reason ?? '',
    };
  });
}
