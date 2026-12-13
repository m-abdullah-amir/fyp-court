import { useCallback, useEffect, useRef, useState } from 'react';
import { DUR, PACING, TAKEOVER_SPEECH_MS } from '../lib/motion.js';
import { TURN_COUNT, turnFor } from '../lib/agents.js';

/*
 * The Debate Room's presentation queue (Courtyard spec 6.4, "Pacing").
 *
 * The server sends text much faster than people read, so the room does not show the feed as it
 * arrives. It plays the turns one after another at the screen's own speed:
 *   - each speech is revealed at about 4.5 words per second (2x doubles it),
 *   - a finished speech holds for 2.5 s, then the next speaker takes over,
 *   - "Next speaker" (or Space): the first press shows the rest of the speech, the second moves on,
 *   - if the next speaker is still writing, that seat shows it is thinking,
 *   - "Rebuttals" gets a full-screen title before round 2,
 *   - the verdict and any error wait for the queue (a cancel, or an error before the debate
 *     started, shows at once),
 *   - once the server has finished, "Skip to verdict" jumps to the end.
 *
 * Scenes: idle -> seating -> speech (1..6, with rebuttals between rounds) -> dusk -> verdict
 *                                                       \-> error
 */

const TICK_MS = 50;
const CUT_HOLD_MS = 1200; // a speech cut off by an error holds a little, then the error shows

/** Words with their trailing spaces, so joining a prefix restores the text exactly. */
export function splitWords(text) {
  return text.match(/\S+\s*/g) ?? [];
}

/** Words that are safe to show: the last one may still be arriving unless the message ended. */
function readyWords(tokens, ended) {
  if (ended || !tokens.length) return tokens.length;
  return /\s$/.test(tokens[tokens.length - 1]) ? tokens.length : tokens.length - 1;
}

const START = {
  scene: 'idle',
  sceneAt: 0,
  seq: 0,
  phase: 'entering', // entering (takeover playing) | waiting (no text yet) | revealing | holding
  words: 0,
  total: 0,
  version: 0,
  nextWordAt: 0,
  holdUntil: 0,
  rebuttalsUntil: 0,
  instant: false,
  advanceWhenDone: false,
  cut: false,
  played: [],
};

const snapshot = (s, speed) => ({
  scene: s.scene,
  seq: s.seq,
  phase: s.phase,
  words: s.words,
  total: s.total,
  cut: s.cut,
  instant: s.instant,
  played: s.played,
  speed,
});

function sameSnapshot(a, b) {
  return a.scene === b.scene && a.seq === b.seq && a.phase === b.phase && a.words === b.words
    && a.total === b.total && a.cut === b.cut && a.instant === b.instant && a.played === b.played && a.speed === b.speed;
}

export function useDebatePlayer({ feed, buffers, onCue }) {
  const [speed, setSpeedState] = useState(1);
  const stateRef = useRef({ ...START });
  const feedRef = useRef(feed);
  const speedRef = useRef(speed);
  const cueRef = useRef(onCue);
  const [view, setView] = useState(() => snapshot(START, 1));

  feedRef.current = feed;
  speedRef.current = speed;
  cueRef.current = onCue;

  const publish = useCallback(() => {
    const next = snapshot(stateRef.current, speedRef.current);
    setView((prev) => (sameSnapshot(prev, next) ? prev : next));
  }, []);

  const enterScene = useCallback((scene, patch = {}) => {
    const s = stateRef.current;
    Object.assign(s, { scene, sceneAt: Date.now(), ...patch });
    cueRef.current?.(scene, s);
  }, []);

  const enterSpeech = useCallback(
    (seq) => {
      enterScene('speech', {
        seq,
        phase: 'entering',
        words: 0,
        total: 0,
        version: buffers.get(seq).version,
        instant: false,
        advanceWhenDone: false,
        cut: false,
      });
    },
    [buffers, enterScene],
  );

  const advance = useCallback(() => {
    const s = stateRef.current;
    const f = feedRef.current;
    const done = s.seq;
    s.played = [...s.played, done];
    const next = done + 1;
    if (done >= TURN_COUNT) enterScene('dusk');
    else if (f.status === 'error' && !f.messages[next]) enterScene('error');
    else if (turnFor(next).round !== turnFor(done).round) enterScene('rebuttals', { rebuttalsUntil: Date.now() + PACING.rebuttalsTitleMs });
    else enterSpeech(next);
  }, [enterScene, enterSpeech]);

  const tick = useCallback(() => {
    const s = stateRef.current;
    const f = feedRef.current;
    const now = Date.now();

    // A cancel, or a failure before the debate even started (400, 409, 429...), shows at once.
    const immediate = f.status === 'error' && (!f.debateId || f.error?.code === 'CANCELLED');
    if (immediate && s.scene !== 'error' && s.scene !== 'idle') {
      enterScene('error');
      return publish();
    }

    switch (s.scene) {
      case 'seating':
        if (now - s.sceneAt >= PACING.seatingMs && f.debateId) {
          if (f.status === 'error' && !f.messages[1]) enterScene('error');
          else enterSpeech(1);
        }
        break;

      case 'speech': {
        const msg = f.messages[s.seq];
        const buf = buffers.get(s.seq);
        if (buf.version !== s.version) {
          // A provider fallback restarted this answer: start revealing it again.
          Object.assign(s, { version: buf.version, words: 0, phase: s.phase === 'entering' ? 'entering' : 'waiting' });
        }
        if (!msg) {
          if (f.status === 'error') enterScene('error');
          else if (s.phase !== 'entering' || now >= s.sceneAt + TAKEOVER_SPEECH_MS) s.phase = 'waiting';
          break;
        }
        const ended = msg.complete || buf.complete || f.status === 'error';
        const tokens = splitWords(buf.text);
        const ready = readyWords(tokens, ended);
        s.total = ended ? tokens.length : 0;

        if (s.phase === 'entering' && now >= s.sceneAt + TAKEOVER_SPEECH_MS) s.phase = 'waiting';
        if (s.phase === 'waiting') {
          if (ready > 0) {
            s.phase = 'revealing';
            s.nextWordAt = now;
          } else if (ended) {
            s.cut = true;
            advance();
            break;
          }
        }
        if (s.phase === 'revealing') {
          if (s.instant) {
            s.words = ready;
          } else if (s.words < ready && now >= s.nextWordAt) {
            s.words += 1;
            s.nextWordAt = now + 1000 / (PACING.wordsPerSecond * speedRef.current);
          }
          if (s.words >= ready && ended) {
            s.words = tokens.length;
            s.cut = !msg.complete;
            s.phase = 'holding';
            s.holdUntil = now + (s.cut ? CUT_HOLD_MS : PACING.holdMs) / speedRef.current;
            if (s.advanceWhenDone) {
              advance();
              break;
            }
          }
        }
        if (s.phase === 'holding' && now >= s.holdUntil) advance();
        break;
      }

      case 'rebuttals':
        if (now >= s.rebuttalsUntil) enterSpeech(s.seq + 1);
        break;

      case 'dusk':
        // The lamps go out (900 ms), then Titan's status lines stay up for at least 2.5 s.
        if (now - s.sceneAt >= DUR.dusk * 1000 + PACING.minDeliberationMs) {
          if (f.verdict) enterScene('verdict');
          else if (f.status === 'error') enterScene('error');
        }
        break;

      default:
        break;
    }
    publish();
  }, [advance, buffers, enterScene, enterSpeech, publish]);

  // The clock runs only while something is playing.
  const running = !['idle', 'verdict', 'error'].includes(view.scene);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [running, tick]);

  // React to feed changes straight away (an error, a verdict) instead of on the next tick.
  useEffect(() => {
    if (stateRef.current.scene !== 'idle') tick();
  }, [feed, tick]);

  /** A new debate starts: the panel takes their seats. */
  const begin = useCallback(() => {
    stateRef.current = { ...START };
    enterScene('seating');
    publish();
  }, [enterScene, publish]);

  /** "Next speaker" / Space: first press shows the rest of the speech, the second moves on. */
  const next = useCallback(() => {
    const s = stateRef.current;
    if (s.scene === 'rebuttals') {
      enterSpeech(s.seq + 1);
    } else if (s.scene === 'speech') {
      if (s.phase === 'holding') advance();
      else if (!s.instant) s.instant = true;
      else s.advanceWhenDone = true;
    }
    tick();
  }, [advance, enterSpeech, tick]);

  /** Once the server has finished: play no more speeches, go straight to the verdict. */
  const skipToVerdict = useCallback(() => {
    const s = stateRef.current;
    const f = feedRef.current;
    if (f.status !== 'done') return;
    const all = Object.keys(f.messages).map(Number).sort((a, b) => a - b);
    s.played = all;
    enterScene('dusk');
    publish();
  }, [enterScene, publish]);

  const setSpeed = useCallback((value) => {
    speedRef.current = value;
    setSpeedState(value);
  }, []);

  return { view, begin, next, skipToVerdict, setSpeed };
}
