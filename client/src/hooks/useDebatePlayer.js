import { useCallback, useEffect, useRef, useState } from 'react';
import { DUR, PACING, TAKEOVER_SPEECH_MS } from '../lib/motion.js';
import { TURN_COUNT, turnFor } from '../lib/agents.js';
import { judgeLine } from '../lib/verdict.js';
import { SPEED_RATE, VOICE_TIMING, voice } from '../lib/voices.js';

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
 *   - at dusk Titan weighs the evidence (status lines, at least 2.5 s and until the verdict is in),
 *     then says his line (the start of his summary) word by word, holds it 3 s, and only then
 *     does the verdict sheet come up. Next / Space: the first press shows the whole line, the
 *     second goes to the verdict. With reduced motion the line shows at once and holds 4 s.
 *   - with voices on, each speech (and Titan's line) is read aloud a sentence at a time, and the
 *     text follows the voice word by word. Where a voice does not report its words, the text runs
 *     at reading pace but never past the sentence being spoken. A speech holds until its voice has
 *     finished. Next / Space stops the voice and moves on at once.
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
  // speech: entering (takeover playing) | waiting (no text yet) | revealing | holding
  // dusk:   weighing | revealing (Titan's line) | holding
  phase: 'entering',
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
  line: [], // Titan's line, as words
  lineAt: 0,
  whole: false, // reduced motion: Titan's line shows at once
  v: null, // the voice reading the current speech or line (see driveVoice)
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

// ---- Voices ----

const SENTENCE_END = /[.!?…]["'”’)\]]*\s+$/;
const ABBREVIATION = /^(e\.g|i\.e|etc|vs|dr|mr|mrs|ms|no|approx)\.\s*$/i;
const PAUSE = /[,;:]\s+$/;

/**
 * Where the next spoken chunk ends: the end of the sentence starting at `from`. A long sentence
 * breaks at a comma after 14 words, or after 32 words at most (Chrome cuts off long utterances).
 * null: the sentence has not fully arrived yet.
 */
export function chunkEnd(tokens, from, ready, ended) {
  let pause = 0;
  for (let i = from; i < ready; i += 1) {
    const n = i - from + 1;
    const t = tokens[i];
    if (SENTENCE_END.test(t) && !ABBREVIATION.test(t)) return i + 1;
    if (n >= 14 && PAUSE.test(t)) pause = i + 1;
    if (n >= 24 && pause) return pause;
    if (n >= 32) return i + 1;
  }
  if (ended && ready > from) return ready;
  return null;
}

// Voices that said a whole sentence without reporting a single word: don't wait for their words.
const silentVoices = new Set();

const freshVoice = () => ({ next: 0, chunk: null, active: false, failed: false, retried: false, waitUntil: 0 });

function startChunk(key, tokens, start, end, now, speed) {
  const offsets = [];
  let text = '';
  for (let i = start; i < end; i += 1) {
    offsets.push(text.length);
    text += tokens[i];
  }
  const c = {
    start,
    end,
    saidAt: now,
    startedAt: 0,
    started: false,
    done: false,
    ok: false,
    error: null,
    words: 0, // word events heard
    spoken: start, // words said so far (the one being said included)
    startLimit: voice.startLimit(key),
    maxMs: ((end - start) / VOICE_TIMING.wordsPerSecond) * 1000 + VOICE_TIMING.endSlackMs,
  };
  c.voiceName = voice.say(key, text.trim(), {
    rateScale: SPEED_RATE[speed] ?? 1,
    onStart: () => {
      c.started = true;
      c.startedAt = Date.now();
    },
    onWord: (charIndex) => {
      let k = 0;
      while (k + 1 < offsets.length && offsets[k + 1] <= charIndex) k += 1;
      c.words += 1;
      c.spoken = Math.max(c.spoken, start + k + 1);
    },
    onEnd: (ok, error) => {
      c.done = true;
      c.ok = ok;
      c.error = error ?? null;
    },
  });
  return c;
}

/** A voice did not start, or broke off: try the sentence once more in another voice, then go silent. */
function voiceFailed(s, c, now) {
  voice.stop();
  if (c.voiceName) voice.markFailed(c.voiceName);
  const v = s.v;
  v.chunk = null;
  if (v.retried) {
    v.failed = true; // read the rest of this speech silently, at reading pace
    return null;
  }
  v.retried = true;
  v.next = c.start;
  v.waitUntil = now + 120; // Chrome can drop a speak() that follows cancel() too closely
  return { cap: c.start, follow: false, done: false };
}

/**
 * The voice for the speech (or Titan's line) on screen: says it a sentence at a time and tells the
 * reveal how far it may go. null: nothing is being voiced (voices off or unsupported, the voice
 * failed, or the person skipped ahead), so the reveal runs at reading pace.
 *   cap: words that may be shown; follow: the voice reports each word, so the text follows it
 *   exactly; done: the voice has said everything.
 */
function driveVoice(s, key, tokens, ready, ended, now, speed) {
  const v = s.v;
  if (!v || !voice.canSpeak() || v.failed || s.instant) {
    if (v?.chunk) {
      voice.stop();
      v.chunk = null;
    }
    if (v) v.active = false;
    return null;
  }
  if (!v.active) {
    v.active = true;
    v.next = s.words; // switched on mid-speech: start where the text is
  }
  let c = v.chunk;
  if (c) {
    if (!c.started && !c.done && now - c.saidAt > c.startLimit) return voiceFailed(s, c, now);
    if (c.done && !c.ok && c.error !== 'interrupted' && c.error !== 'canceled') return voiceFailed(s, c, now);
    if (c.started && !c.done && now - c.startedAt > c.maxMs) {
      voice.stop(); // the end event never came (a known Chrome bug): move on
      c.done = true;
    }
    if (c.done) {
      if (c.ok && c.words === 0 && c.voiceName) silentVoices.add(c.voiceName);
      v.next = Math.max(v.next, c.end);
      v.chunk = null;
      c = null;
    }
  }
  if (!c) {
    if (v.next >= tokens.length && ended) return { cap: tokens.length, follow: false, done: true };
    const end = now < v.waitUntil ? null : chunkEnd(tokens, v.next, ready, ended);
    if (end === null) return { cap: v.next, follow: false, done: false };
    c = startChunk(key, tokens, v.next, end, now, speed);
    v.chunk = c;
  }
  if (c.words > 0) return { cap: c.spoken, follow: true, done: false };
  // No word events (yet): hold the text a moment for the voice to start and report its first word;
  // after that, run at reading pace, but never past the sentence being spoken.
  const waiting = c.started
    ? !silentVoices.has(c.voiceName) && now - c.startedAt < VOICE_TIMING.wordGraceMs
    : now - c.saidAt < VOICE_TIMING.startGraceMs;
  return { cap: waiting ? c.start : c.end, follow: false, done: false };
}

/** One step of the word reveal: follow the voice, or the reading pace (never past what it allows). */
function revealStep(s, ready, now, vc, speed) {
  if (s.instant || s.whole) {
    s.words = ready;
    return;
  }
  if (vc?.follow) {
    s.words = Math.max(s.words, Math.min(ready, vc.cap));
    return;
  }
  const cap = Math.min(ready, vc ? vc.cap : Infinity);
  if (s.words < cap && now >= s.nextWordAt) {
    s.words += 1;
    s.nextWordAt = now + 1000 / (PACING.wordsPerSecond * speed);
  }
}

export function useDebatePlayer({ feed, buffers, onCue, reduced = false }) {
  const [speed, setSpeedState] = useState(1);
  const stateRef = useRef({ ...START });
  const feedRef = useRef(feed);
  const speedRef = useRef(speed);
  const cueRef = useRef(onCue);
  const reducedRef = useRef(reduced);
  const [view, setView] = useState(() => snapshot(START, 1));

  feedRef.current = feed;
  speedRef.current = speed;
  cueRef.current = onCue;
  reducedRef.current = reduced;

  const publish = useCallback(() => {
    const next = snapshot(stateRef.current, speedRef.current);
    setView((prev) => (sameSnapshot(prev, next) ? prev : next));
  }, []);

  const enterScene = useCallback((scene, patch = {}) => {
    const s = stateRef.current;
    voice.stop(); // a new scene never talks over the last one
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
        v: freshVoice(),
      });
    },
    [buffers, enterScene],
  );

  const enterDusk = useCallback(() => {
    enterScene('dusk', { phase: 'weighing', words: 0, total: 0, line: [], whole: false, instant: false, advanceWhenDone: false, cut: false, v: null });
  }, [enterScene]);

  const advance = useCallback(() => {
    const s = stateRef.current;
    const f = feedRef.current;
    const done = s.seq;
    s.played = [...s.played, done];
    const next = done + 1;
    if (done >= TURN_COUNT) enterDusk();
    else if (f.status === 'error' && !f.messages[next]) enterScene('error');
    else if (turnFor(next).round !== turnFor(done).round) enterScene('rebuttals', { rebuttalsUntil: Date.now() + PACING.rebuttalsTitleMs });
    else enterSpeech(next);
  }, [enterDusk, enterScene, enterSpeech]);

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
          // A provider fallback restarted this answer: start revealing (and reading) it again.
          voice.stop();
          Object.assign(s, { version: buf.version, words: 0, phase: s.phase === 'entering' ? 'entering' : 'waiting', v: freshVoice() });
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
          const vc = driveVoice(s, turnFor(s.seq).agentKey, tokens, ready, ended, now, speedRef.current);
          revealStep(s, ready, now, vc, speedRef.current);
          if (s.words >= ready && ended && (!vc || vc.done)) {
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
        if (s.phase === 'weighing') {
          // The lamps go out (900 ms), then Titan's status lines stay up for at least 2.5 s, and for
          // as long as the verdict is still coming. Then he says his line.
          if (now - s.sceneAt < DUR.dusk * 1000 + PACING.minDeliberationMs) break;
          if (f.verdict) {
            const line = splitWords(judgeLine(f.verdict));
            Object.assign(s, { phase: 'revealing', line, total: line.length, words: 0, nextWordAt: now, lineAt: now, whole: reducedRef.current, v: freshVoice() });
          } else if (f.status === 'error') {
            enterScene('error');
            break;
          }
        }
        if (s.phase === 'revealing') {
          const ready = s.line.length;
          const vc = driveVoice(s, 'judge', s.line, ready, true, now, speedRef.current);
          revealStep(s, ready, now, vc, speedRef.current);
          if (s.words >= ready && (!vc || vc.done)) {
            s.phase = 'holding';
            s.holdUntil = reducedRef.current
              ? Math.max(s.lineAt + PACING.judgeHoldReducedMs, now + 1000)
              : now + PACING.judgeHoldMs;
          }
        }
        if (s.phase === 'holding' && now >= s.holdUntil) enterScene('verdict');
        break;

      default:
        break;
    }
    publish();
  }, [advance, buffers, enterScene, enterSpeech, publish]);

  // Leaving the room stops any voice at once.
  useEffect(() => () => voice.stop({ all: true }), []);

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
    voice.warmUp(); // cloud voices connect while the panel takes their seats
    publish();
  }, [enterScene, publish]);

  /**
   * "Next speaker" / Space: first press shows the rest of the speech, the second moves on.
   * At dusk, once Titan is speaking: the first press shows his whole line, the second the verdict.
   */
  const next = useCallback(() => {
    const s = stateRef.current;
    if (s.scene === 'dusk') {
      if (s.phase === 'revealing') {
        voice.stop();
        s.instant = true;
        s.words = s.line.length;
      } else if (s.phase === 'holding') enterScene('verdict');
    } else if (s.scene === 'rebuttals') {
      enterSpeech(s.seq + 1);
    } else if (s.scene === 'speech') {
      if (s.phase === 'holding') advance();
      else if (voice.canSpeak()) {
        // With voices on, Next stops the voice and moves on in one press (once the text is in).
        voice.stop();
        s.instant = true;
        s.advanceWhenDone = true;
      } else if (!s.instant) s.instant = true;
      else s.advanceWhenDone = true;
    }
    tick();
  }, [advance, enterScene, enterSpeech, tick]);

  /** Once the server has finished: play no more speeches, go straight to the verdict. */
  const skipToVerdict = useCallback(() => {
    const s = stateRef.current;
    const f = feedRef.current;
    if (f.status !== 'done') return;
    const all = Object.keys(f.messages).map(Number).sort((a, b) => a - b);
    s.played = all;
    enterDusk();
    publish();
  }, [enterDusk, publish]);

  const setSpeed = useCallback((value) => {
    speedRef.current = value;
    setSpeedState(value);
  }, []);

  return { view, begin, next, skipToVerdict, setSpeed };
}
