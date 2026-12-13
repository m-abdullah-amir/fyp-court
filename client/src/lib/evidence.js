// The evidence wall, as the room plays it. Mirrors server/src/services/evidence.js:
// each opening speech pins one exhibit (A: Valeria, B: Fox, C: Jude); each rebuttal can concede
// one exhibit and challenge one; Titan rules on every exhibit in his verdict.
//
// The server sends each turn's evidence as soon as the panelist has written it, which is long
// before the room has read the speech out. So the room keeps "cues": a pin lands when the speech
// has been read to the end, and a rebuttal's concession and challenge land part-way through it.

import { AGENTS } from './agents.js';

export const EXHIBIT_OF = { advocate: 'A', skeptic: 'B', engineer: 'C' };

export const STATUS_LABELS = { standing: 'Stands', contested: 'Contested', shaken: 'Shaken' };
export const RULING_LABELS = { upheld: 'Upheld', partly: 'Partly upheld', overruled: 'Overruled' };

export function statusOf(marks) {
  const challenged = marks.some((m) => m.type === 'challenge');
  const conceded = marks.some((m) => m.type === 'concede');
  if (!challenged) return 'standing';
  return conceded ? 'contested' : 'shaken';
}

/**
 * The cues of one turn: [{ id, seq, kind: 'pin' | 'concede' | 'challenge', target, by, at }].
 * `at` is how far through the speech (0 to 1) the cue lands. A rebuttal concedes before it
 * pushes back, so with two moves they land at about 30% and 60%.
 */
export function cuesFor(seq, agentKey, evidence) {
  if (!evidence) return [];
  if (evidence.kind === 'exhibit') return [{ id: `${seq}:pin`, seq, kind: 'pin', target: evidence.letter, by: agentKey, at: 1 }];
  const moves = evidence.moves ?? [];
  return moves.map((move, k) => ({
    id: `${seq}:${move.type}:${move.target}`,
    seq,
    kind: move.type,
    target: move.target,
    by: agentKey,
    at: ((k + 1) / (moves.length + 1)) * 0.9,
  }));
}

/**
 * The wall from the feed's messages and the cues that have landed. Exhibits whose pin has fired
 * but not landed yet come back with `landed: false`, so the wall can keep their place (a thread
 * is on its way to them).
 */
export function buildWall(messages, fired, landed) {
  const exhibits = [];
  for (const seq of [1, 2, 3]) {
    const msg = messages[seq];
    const ev = msg?.evidence;
    const id = `${seq}:pin`;
    if (ev?.kind !== 'exhibit' || !fired.has(id)) continue;
    exhibits.push({ letter: ev.letter, agentKey: msg.agentKey, text: ev.text, seq, landed: landed.has(id), marks: [] });
  }
  const byLetter = Object.fromEntries(exhibits.map((e) => [e.letter, e]));
  for (const seq of [4, 5, 6]) {
    const msg = messages[seq];
    for (const cue of cuesFor(seq, msg?.agentKey, msg?.evidence)) {
      const exhibit = byLetter[cue.target];
      if (exhibit?.landed && landed.has(cue.id)) exhibit.marks.push({ id: cue.id, type: cue.kind, by: cue.by, seq });
    }
  }
  return exhibits.map((e) => ({ ...e, status: statusOf(e.marks) }));
}

/** "Pinned as Exhibit B: No dataset yet." / "Concedes Exhibit B, challenges Exhibit A." */
export function evidenceLine(evidence) {
  if (!evidence) return '';
  if (evidence.kind === 'exhibit') return `Pinned as Exhibit ${evidence.letter}: ${evidence.text}`;
  return movesText(evidence.moves ?? [], ', ');
}

/**
 * "Concedes Exhibit B, challenges Exhibit A". A speaker who concedes and challenges the same exhibit
 * gave ground on part of it: "Concedes part of Exhibit B and challenges the rest".
 */
function movesText(moves, sep) {
  const has = (type, target) => moves.some((mv) => mv.type === type && mv.target === target);
  const seen = new Set();
  const parts = [];
  for (const mv of moves) {
    if (seen.has(mv.target)) continue;
    if (has('concede', mv.target) && has('challenge', mv.target)) {
      parts.push(`concedes part of Exhibit ${mv.target} and challenges the rest`);
      seen.add(mv.target);
    } else {
      parts.push(`${mv.type === 'concede' ? 'concedes' : 'challenges'} Exhibit ${mv.target}`);
    }
  }
  if (!parts.length) return '';
  const text = parts.join(sep);
  return text[0].toUpperCase() + text.slice(1);
}

/** What Titan "notes" when a cue lands: "noted Exhibit B", "noted Fox's challenge to A". */
export function noteFor(cue) {
  const name = AGENTS[cue.by]?.name ?? '';
  if (cue.kind === 'pin') return `noted Exhibit ${cue.target}`;
  if (cue.kind === 'concede') return `noted ${name}'s concession on ${cue.target}`;
  return `noted ${name}'s challenge to ${cue.target}`;
}

/**
 * Small screens: what speech `seq` has put on the wall so far (only what has landed), for the line
 * under the speech. "Pinned as Exhibit B: ..." / "Concedes Exhibit B · challenges Exhibit A".
 */
export function speechNote(seq, exhibits) {
  const pinned = exhibits.find((e) => e.seq === seq && e.landed);
  if (pinned) return `Pinned as Exhibit ${pinned.letter}: ${pinned.text}`;
  const moves = exhibits.flatMap((e) => e.marks.filter((mk) => mk.seq === seq).map((mk) => ({ type: mk.type, target: e.letter })));
  return movesText(moves, ' · ') || null;
}
