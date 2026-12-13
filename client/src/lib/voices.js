// Panelist voices: the browser's own speech synthesis (Web Speech API). Free, no audio files.
// Every voice setting lives here: who sounds like what, how voices are picked, and the timings that
// decide when a voice has failed.
//
// Off by default, and the choice is remembered (localStorage). Nothing is spoken until the person
// has clicked or pressed a key on the page, because browsers block audio before that.
// Edge's "Online (Natural)" voices are Microsoft's cloud voices: the text being read goes to
// Microsoft, as with any use of those voices. Other voices run on the device.

const STORAGE_KEY = 'fyp.voice';

/**
 * Each agent's voice. `gender` is what we look for in the voice list; `prefer` is a ranked list of
 * voice names that suit the character (Edge's natural voices first, then the Windows, Apple and
 * Chrome's Google voices). pitch and rate are the browser's 0-2 multipliers, kept apart
 * so the four sound different even when two share a voice. Titan is deeper and slower.
 */
export const VOICE_SETTINGS = {
  advocate: {
    gender: 'female',
    pitch: 1.08,
    rate: 1.03,
    prefer: ['aria', 'jenny', 'ava', 'emma', 'google us english', 'samantha', 'zira', 'michelle', 'allison'],
  },
  skeptic: {
    gender: 'male',
    pitch: 1,
    rate: 1.07,
    prefer: ['eric', 'andrew', 'ryan', 'steffan', 'guy', 'google uk english male', 'daniel', 'mark', 'alex', 'david'],
  },
  engineer: {
    gender: 'female',
    pitch: 0.94,
    rate: 0.97,
    prefer: ['sonia', 'libby', 'natasha', 'emma', 'michelle', 'google uk english female', 'hazel', 'karen', 'susan', 'zira'],
  },
  judge: {
    gender: 'male',
    pitch: 0.8,
    rate: 0.88,
    prefer: ['christopher', 'guy', 'brian', 'roger', 'davis', 'thomas', 'george', 'david', 'daniel', 'google uk english male', 'mark'],
  },
};

// The order voices are handed out in, so the panel speaking most gets first pick.
const PICK_ORDER = ['advocate', 'skeptic', 'engineer', 'judge'];

/** 2x reading speed speaks faster too, but not twice as fast. */
export const SPEED_RATE = { 1: 1, 2: 1.45 };

/** When a voice counts as failed (ms). The first cloud voice of a visit has to connect first. */
export const VOICE_TIMING = {
  startMs: 4500, // no "start" event this long after speaking: give up on that voice
  coldStartMs: 7000, // the same, for the first cloud voice of the visit
  wordsPerSecond: 2, // a slow speaker, for the "never ended" check
  endSlackMs: 5000, // started, but no "end" this long after it should have finished: treat it as ended
  startGraceMs: 1000, // the text waits this long for a voice to start, then runs on at reading pace
  wordGraceMs: 800, // after it starts, this long for its first word event (some voices send none)
};

// Voice names that tell us the speaker (the Web Speech API does not say).
const FEMALE = new Set(
  ('aria jenny michelle emma ava amber ashley cora elizabeth jane monica nancy sara sonia libby mia hollie bella olivia '
    + 'abbie natasha annette carly freya clara neerja emily molly luna leah yan rosa imani ezinne asilia zira hazel susan '
    + 'catherine linda heera heather samantha karen moira tessa fiona veena victoria allison serena martha nicky zoe '
    + 'joelle noelle kathy kate').split(' '),
);
const MALE = new Set(
  ('guy christopher eric roger steffan andrew brian davis jason tony ryan thomas william liam prabhat connor mitchell '
    + 'wayne luke sam james abeo chilemba elimu david mark george richard ravi sean alex daniel fred tom oliver arthur '
    + 'aaron evan nathan gordon lee rishi').split(' '),
);
const CHILD = new Set(['ana', 'maisie']); // children's voices: not for a panel
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|junior|ralph)\b/i;

const supportedNow = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';

function firstName(v) {
  return v.name.toLowerCase().replace(/^(microsoft|google|apple)\s+/, '').split(/[\s(-]/)[0];
}

function genderOf(v) {
  const n = v.name.toLowerCase();
  if (/\bfemale\b/.test(n)) return 'female';
  if (/\bmale\b/.test(n)) return 'male';
  if (n.startsWith('google us english')) return 'female';
  const first = firstName(v);
  if (FEMALE.has(first)) return 'female';
  if (MALE.has(first)) return 'male';
  return null;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function score(v, key) {
  const n = v.name.toLowerCase();
  let s = 0;
  if (n.includes('natural')) s += 40; // Edge's neural voices: by far the most natural
  if (n.includes('online')) s += 10;
  // Chrome's Google voices sound fine but pause about 2 s before every sentence (each one is fetched
  // when its turn comes) and never report their words, so the device's own voices come first. A Google
  // voice is still used to give a panelist a voice of their own when the device has run out.
  if (n.startsWith('google')) s -= 10;
  if (/enhanced|premium|neural/.test(n)) s += 30; // Apple's better voices
  if (n.includes('multilingual')) s -= 6; // the English-only twin reads English a touch better
  if (/^en[-_](us|gb)/i.test(v.lang)) s += 4;
  const i = VOICE_SETTINGS[key].prefer.findIndex((p) => new RegExp(`\\b${escape(p)}\\b`).test(n));
  if (i >= 0) s += 30 - i * 2;
  return s;
}

// ---- State ----
let voices = [];
let assigned = {}; // agent key -> SpeechSynthesisVoice | null
let on = false;
let gestured = false;
let cloudDown = false; // a cloud voice failed: use the device's voices for the rest of the visit
let cloudWarm = false; // a cloud voice has started once: it connects fast from now on
const failedNames = new Set();
const listeners = new Set();
const live = new Set(); // Chrome drops events of utterances it has garbage-collected: keep them
let current = null;
let warming = null; // the silent warm-up utterance, while it is queued or speaking
let pendingSpeak = 0;

try {
  on = localStorage.getItem(STORAGE_KEY) === '1';
} catch {
  /* private mode: off */
}

function assign() {
  const usable = voices.filter(
    (v) => !failedNames.has(v.name) && !(cloudDown && !v.localService) && !NOVELTY.test(v.name) && !CHILD.has(firstName(v)),
  );
  const english = usable.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const pool = english.length ? english : usable;
  const used = new Set();
  const next = {};
  for (const key of PICK_ORDER) {
    const want = VOICE_SETTINGS[key].gender;
    const ranked = [...pool].sort((a, b) => score(b, key) - score(a, key));
    // The right gender first, then a voice nobody else has; a shared voice still sounds different
    // through pitch and rate.
    const pick = ranked.find((v) => genderOf(v) === want && !used.has(v.name))
      ?? ranked.find((v) => genderOf(v) === want)
      ?? ranked.find((v) => !genderOf(v) && !used.has(v.name))
      ?? ranked.find((v) => !used.has(v.name))
      ?? ranked[0]
      ?? null;
    next[key] = pick;
    if (pick) used.add(pick.name);
  }
  assigned = next;
}

function notify() {
  listeners.forEach((fn) => fn());
}

function loadVoices() {
  voices = window.speechSynthesis.getVoices();
  assign();
  notify();
}

if (supportedNow()) {
  // Chrome and Edge fill the list later (Edge twice: device voices, then its cloud voices), and say so
  // with "voiceschanged". The voices are chosen again each time.
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
  if (window.speechSynthesis.getVoices().length) loadVoices();
  const mark = () => {
    gestured = true;
  };
  window.addEventListener('pointerdown', mark, { capture: true, once: true });
  window.addEventListener('keydown', mark, { capture: true, once: true });
  // Leaving the page stops the panel mid-sentence (speech would otherwise carry on in some browsers).
  window.addEventListener('pagehide', () => voice.stop({ all: true }));
}

function detach(u) {
  u.onstart = null;
  u.onboundary = null;
  u.onend = null;
  u.onerror = null;
}

export const voice = {
  /** The browser can speak (the toggle is hidden otherwise). */
  supported: () => supportedNow() && voices.length > 0,
  isOn: () => on,
  setOn(value) {
    on = Boolean(value);
    try {
      localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (!on) voice.stop({ all: true });
    notify();
  },
  /** The person has clicked or pressed a key on this page (browsers block speech before that). */
  activated: () => (navigator.userActivation ? navigator.userActivation.hasBeenActive : gestured),
  canSpeak: () => on && supportedNow() && voice.activated(),
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** { advocate: 'Microsoft Aria Online (Natural) - English (United States)', ... } */
  assignments: () => Object.fromEntries(Object.entries(assigned).map(([k, v]) => [k, v?.name ?? 'browser default'])),
  /** How long to wait for an agent's voice to start before giving up on it. */
  startLimit(key) {
    const v = assigned[key];
    return v && !v.localService && !cloudWarm ? VOICE_TIMING.coldStartMs : VOICE_TIMING.startMs;
  },

  /**
   * Speak `text` in an agent's voice. Callbacks: onStart(), onWord(charIndex) for each word as it
   * is spoken (not every voice reports words), onEnd(ok, error). Returns the voice's name.
   */
  say(key, text, { rateScale = 1, onStart, onWord, onEnd } = {}) {
    if (!supportedNow()) return null;
    const v = assigned[key] ?? null;
    const set = VOICE_SETTINGS[key];
    const u = new SpeechSynthesisUtterance(text);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    } else u.lang = 'en-GB';
    u.pitch = set.pitch;
    u.rate = Math.min(2, set.rate * rateScale);
    const finish = (ok, error) => {
      detach(u);
      live.delete(u);
      if (current === u) current = null;
      onEnd?.(ok, error);
    };
    u.onstart = () => {
      if (v && !v.localService) cloudWarm = true;
      onStart?.();
    };
    u.onboundary = (e) => {
      if (e.name === 'word' || e.name === undefined) onWord?.(e.charIndex);
    };
    u.onend = () => finish(true);
    u.onerror = (e) => finish(false, e.error);
    live.add(u);
    current = u;
    const speakNow = () => {
      window.speechSynthesis.resume?.(); // Chrome can be left paused after an error
      window.speechSynthesis.speak(u);
    };
    if (warming) {
      // The silent warm-up has done its job (or never will): it must not hold up the real speech,
      // which would otherwise queue behind it.
      detach(warming);
      live.delete(warming);
      warming = null;
      window.speechSynthesis.cancel();
      clearTimeout(pendingSpeak);
      pendingSpeak = setTimeout(() => {
        if (current === u) speakNow();
      }, 120); // Chrome can drop a speak() that follows cancel() too closely
    } else speakNow();
    return v?.name ?? null;
  },

  /**
   * Stop speaking now (Next, Cancel, the end of the debate). Leaves a silent warm-up alone unless
   * `all` (leaving the room or the page).
   */
  stop({ all = false } = {}) {
    if (!supportedNow() || (!current && !all)) return;
    clearTimeout(pendingSpeak);
    warming = null;
    live.forEach(detach);
    live.clear();
    current = null;
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) window.speechSynthesis.cancel();
  },

  /**
   * A voice failed to start or broke off. Pick again without it; a cloud voice failing usually
   * means the network, so all cloud voices step aside for the rest of the visit.
   */
  markFailed(name) {
    const v = voices.find((x) => x.name === name);
    if (v) failedNames.add(v.name);
    if (v && !v.localService) cloudDown = true;
    assign();
    notify();
  },

  /**
   * Cloud voices take a few seconds to connect the first time. Saying a silent word while the panel
   * takes their seats gets that done before the first speech.
   */
  warmUp(key = 'advocate') {
    if (!voice.canSpeak() || cloudWarm || current || warming) return;
    const v = assigned[key];
    if (!v || v.localService) return;
    const u = new SpeechSynthesisUtterance('Welcome.');
    u.voice = v;
    u.lang = v.lang;
    u.volume = 0;
    const done = () => {
      live.delete(u);
      if (warming === u) warming = null;
    };
    u.onstart = () => {
      cloudWarm = true;
    };
    u.onend = done;
    u.onerror = done;
    live.add(u);
    warming = u;
    window.speechSynthesis.speak(u);
  },
};
