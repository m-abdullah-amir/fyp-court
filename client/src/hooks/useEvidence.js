import { useEffect, useMemo, useRef, useState } from 'react';
import { splitWords } from './useDebatePlayer.js';
import { buildWall, cuesFor } from '../lib/evidence.js';
import { EVIDENCE } from '../lib/motion.js';

const EXPECTED_WORDS = 80; // a speech still arriving is read against at least this length

/** How far the room has read speech `seq` out loud, 0 to 1. */
function progressOf(seq, view, feed, buffers) {
  if (view.scene === 'dusk' || view.scene === 'verdict' || view.played.includes(seq)) return 1;
  if (view.scene !== 'speech' || view.seq !== seq) return 0;
  if (view.phase === 'holding') return 1;
  if (view.phase !== 'revealing') return 0;
  const total = splitWords(buffers.get(seq).text).length;
  const known = feed.messages[seq]?.complete ? total : Math.max(total, EXPECTED_WORDS);
  return view.words / Math.max(known, 1);
}

/**
 * The evidence wall as the room plays it.
 *
 * A cue "fires" when the reading reaches it (a pin at the end of an opening speech, a concession and
 * a challenge part-way through a rebuttal). With `threads` on, a fired cue sends a thread of light
 * from the speaker to the exhibit (a flight) and "lands" when the thread arrives; otherwise it lands
 * at once. Cues already passed when the wall first appears land without a flight.
 *
 * Returns { exhibits, flights, lastLanded }: the wall, the threads in the air, and the latest cue
 * that landed (Titan notes it).
 */
export function useEvidence({ feed, view, buffers, threads }) {
  // Fired cues only ever grow (a speech's word count may still change while it streams), unless a
  // provider fallback replaced the turn's evidence.
  const firedRef = useRef(new Map());
  const fired = firedRef.current;
  for (const [id, cue] of fired) {
    if (feed.messages[cue.seq]?.evidence !== cue.evidence) fired.delete(id);
  }
  for (const msg of Object.values(feed.messages)) {
    const progress = progressOf(msg.seq, view, feed, buffers);
    for (const cue of cuesFor(msg.seq, msg.agentKey, msg.evidence)) {
      if (progress >= cue.at && !fired.has(cue.id)) fired.set(cue.id, { ...cue, evidence: msg.evidence });
    }
  }
  const firedKey = [...fired.keys()].sort().join('|');

  const [landed, setLanded] = useState(() => new Set());
  const [flights, setFlights] = useState([]);
  const [lastLanded, setLastLanded] = useState(null);
  const seenRef = useRef(null); // cue ids already handled; null until the first pass
  const timersRef = useRef([]);

  useEffect(() => {
    const ids = firedKey ? firedKey.split('|') : [];
    const firstPass = seenRef.current === null;
    const seen = seenRef.current ?? new Set();
    seenRef.current = seen;
    // Forget cues that were withdrawn (provider fallback), so they can fire again.
    for (const id of seen) if (!ids.includes(id)) seen.delete(id);
    setLanded((prev) => {
      const next = new Set([...prev].filter((id) => ids.includes(id)));
      return next.size === prev.size ? prev : next;
    });

    const fresh = ids
      .filter((id) => !seen.has(id))
      .map((id) => firedRef.current.get(id))
      .filter(Boolean)
      .sort((a, b) => a.seq - b.seq || a.at - b.at);
    fresh.forEach((cue) => seen.add(cue.id));
    if (!fresh.length) return;

    const land = (cue) => {
      setLanded((prev) => new Set(prev).add(cue.id));
      setLastLanded({ ...cue, landedAt: Date.now() });
    };
    if (firstPass || !threads) {
      setLanded((prev) => new Set([...prev, ...fresh.map((c) => c.id)]));
      if (!firstPass) setLastLanded({ ...fresh[fresh.length - 1], landedAt: Date.now() });
      return;
    }
    fresh.forEach((cue, i) => {
      const startIn = i * EVIDENCE.staggerMs;
      timersRef.current.push(
        setTimeout(() => setFlights((prev) => [...prev, { ...cue, key: `${cue.id}@${Date.now()}` }]), startIn),
        setTimeout(() => land(cue), startIn + EVIDENCE.threadMs),
        setTimeout(() => setFlights((prev) => prev.filter((f) => f.id !== cue.id)), startIn + EVIDENCE.flightMs),
      );
    });
  }, [firedKey, threads]);

  // Timers are only cleared when the room goes: a new cue must never cancel one in flight.
  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  const exhibits = useMemo(() => buildWall(feed.messages, fired, landed), [feed.messages, firedKey, landed]); // eslint-disable-line react-hooks/exhaustive-deps

  return { exhibits, flights, lastLanded };
}
