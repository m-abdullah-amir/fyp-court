// The Courtyard motion language. Every duration and easing used by the UI lives here, so it can
// be explained in one place. Framer Motion takes seconds; timers take milliseconds (the *_MS names).
//
// Rules: animate only transform and opacity; draw large shapes at their final size and scale them
// up from small, so edges stay sharp. After dark, slow ambient loops are allowed (lamps breathing,
// dust in the light, the odd shooting star); they pause in hidden tabs and are off with reduced motion.
// Reduced motion: crossfades only, no shake or confetti, the final score is shown at once.

/** Big movements: doors, takeovers, rooms. */
export const EASE_BIG = [0.76, 0, 0.24, 1];
/** Small responses: buttons, chips, menus. */
export const EASE_SMALL = [0.22, 1, 0.36, 1];

export const DUR = {
  fast: 0.15, // hover, press
  small: 0.22, // small responses (150-250 ms)
  route: 0.2, // route change: 200 ms fade with 8 px of movement
  big: 0.7, // big movements
  door: 0.8, // "Walk through the door": the start button grows into the room
  dusk: 0.9, // the room fades to night before the verdict
};

/** 5.2 Speaker takeover, in seconds from the moment a new speaker takes the floor. */
export const TAKEOVER = {
  arch: 0, // an arch in the new colour rises from the speaker's seat (lasts DUR.big)
  oldSpeechOut: 0.25, // the old speech lifts 24 px and fades
  nameIn: 0.45, // the new name rises from below a mask
  speechIn: 0.85, // the role appears and the speech begins
  liftPx: 24,
};
export const TAKEOVER_SPEECH_MS = TAKEOVER.speechIn * 1000;

/** 6.4 Pacing: the screen plays speeches at reading speed, whatever speed the server sends them. */
export const PACING = {
  wordsPerSecond: 4.5, // reveal speed at 1x (2x doubles it)
  holdMs: 2500, // a finished speech stays up this long before the next speaker
  seatingMs: 1500, // "The panel is taking their seats..." before the first speaker
  seatStaggerMs: 80, // the three seats rise 80 ms apart
  rebuttalsTitleMs: 1200, // full-screen night title before round 2
  minDeliberationMs: 2500, // Titan's status lines show for at least this long
  statusLineMs: 1100, // each deliberation status line
  judgeHoldMs: 3000, // Titan's line stays up this long after its last word, then the verdict sheet
  judgeHoldReducedMs: 4000, // reduced motion: the whole line at once, held this long
};

/** 5.3 Verdict at dusk. */
export const VERDICT = {
  sheetRise: 0.7,
  scoreCountMs: 1600, // the score counts up from 0
  holdBeforeStampMs: 200,
  stamp: 0.18, // scale 1.6 -> 1, rotate -8deg -> -4deg
  shakePx: 4,
  rowStaggerMs: 120, // category rows fill like a marking sheet
  barFill: 0.6, // one marking bar runs, an ember at its leading edge
  impact: 0.6, // the ring pushed out by the stamp
  relight: 1.4, // after the stamp, the lamps over the sheet warm up
};

/** Light: the speaker stepping into their own light, and a new asker's lamp catching. */
export const LIGHT = {
  halo: 1, // the glow behind a speaker's name
  benchLight: 0.7, // the pool of light sliding along the bench to the next speaker
  lampCatch: 0.8, // New debate: the asking doorway flickers when a new panelist asks
};

/** 5.4 New debate: one question per screen. */
export const QUESTION = { duration: 0.22, offsetPx: 40 };

// ---- Framer Motion presets ----

/** Small spring-free response used by menus, toasts and modals. */
export const small = { duration: DUR.small, ease: EASE_SMALL };
export const big = { duration: DUR.big, ease: EASE_BIG };

// ---- Courtyard after dark ----

/** Landing: the courtyard switches on. Seconds for Framer Motion, *Ms for timers. */
export const NIGHT = {
  headlineDelay: 0.25, // first headline word starts rising
  wordStagger: 0.07,
  wordRise: 0.9,
  stringLightsMs: 350, // the string of lights over the doorways switches on first, bulb by bulb
  bulbGapMs: 55,
  firstLightMs: 900, // the first doorway switches on
  lightGapMs: 450, // then one by one
  foxLineAfterMs: 650, // after the last doorway lights, Fox types his question once
  typeMsPerChar: 30,
};

/**
 * Landing hero, "the docket": the slip under the title box. Each sample case stays caseMs, its score
 * counts up over countMs, then the stamp lands (stamp). It goes round `passes` times, then stops.
 */
export const DOCKET = {
  enter: 0.7, // the slip fades in once the headline has risen
  caseMs: 5200,
  swap: 0.34, // one case gives way to the next
  countMs: 750,
  stamp: 0.3,
  passes: 2,
};

/** Lit path ("How it works"): smoothing for the scroll-drawn line. */
export const PATH_SPRING = { stiffness: 140, damping: 30, mass: 0.4 };

/** Page change: a lit arch grows from a doorway at the bottom of the screen, then dissolves into the new page. */
export const WIPE = { cover: 0.55, reveal: 0.42, fromScale: 0.06 };

/** Verdict stamp sparks. */
export const SPARKS = { count: 14, duration: 0.7, distance: [40, 110] };

/** Dusk: after the lamps go out (900 ms), a spotlight swings in from the left and finds Titan. */
export const SPOTLIGHT = { start: 0.7, sweep: 1.1, findAt: 1.6, fromDeg: 30 };

/**
 * The evidence wall. A thread of the speaker's light runs from their name to the exhibit (thread),
 * then the slip reacts: a new one drops onto its pin, a challenged one swings and slips, a conceded
 * one glows. Cues that land together (Space shows a whole speech at once) go `staggerMs` apart.
 * Titan notes each one for noteMs; swing is the slip's spring on its pin.
 */
export const EVIDENCE = {
  thread: 0.6,
  threadMs: 600,
  flightMs: 1900, // the thread fades once the slip has reacted
  staggerMs: 320,
  noteMs: 2600,
  swing: { type: 'spring', stiffness: 170, damping: 7, mass: 0.9 },
};

/** Takeover burst: the speaker's colour flares from their seat as their room rises. */
export const BURST = { duration: 0.9, sparks: 12, distance: [60, 180] };
