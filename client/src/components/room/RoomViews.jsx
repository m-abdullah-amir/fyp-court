import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, m, useMotionValue } from 'framer-motion';
import clsx from 'clsx';
import Arch from '../courtyard/Arch.jsx';
import Motes from '../courtyard/Motes.jsx';
import { AGENTS, joinNames, providerLabel, turnFor } from '../../lib/agents.js';
import { splitWords } from '../../hooks/useDebatePlayer.js';
import { useFitText } from '../../hooks/useRoomControls.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { DUR, EASE_BIG, EASE_SMALL, LIGHT, PACING, SPOTLIGHT, TAKEOVER } from '../../lib/motion.js';
import styles from './RoomViews.module.css';

const leaveAnimation = {
  animate: { opacity: 0, y: -TAKEOVER.liftPx },
  transition: { delay: TAKEOVER.oldSpeechOut, duration: 0.35, ease: EASE_SMALL },
};

/** "Gemini was busy, so this came from Groq." / "Answered by Groq" */
function providerLine(message) {
  if (!message?.provider) return null;
  const label = message.provider === 'mock' ? 'Mock (practice mode)' : providerLabel(message.provider);
  if (message.fallback) {
    return `${providerLabel(message.fallback.from)} was busy, so this answer came from ${label}.`;
  }
  return `Answered by ${label}`;
}

/**
 * The room before the first speaker: the idea title lettered like a nameplate.
 * `instant` skips the entrance (the door already played it).
 */
export function SeatingView({ title, leaving, instant = false }) {
  return (
    <m.div className={styles.seating} {...(leaving ? leaveAnimation : {})}>
      <p className={styles.plateLabel}>The panel will hear</p>
      <m.h1
        className={styles.nameplate}
        initial={instant ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DUR.big, ease: EASE_BIG, delay: 0.1 }}
      >
        {title}
      </m.h1>
      <m.p
        className={styles.caption}
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DUR.small, delay: 0.5 }}
      >
        The panel is taking their seats...
      </m.p>
    </m.div>
  );
}

/**
 * One speech in its room. Takeover timing: the name rises from below a mask at 450 ms, the role
 * and the speech start at 850 ms. The speech is aria-hidden while it is revealed; the finished
 * text is announced once by the room's log. `evidenceNote` (small screens, where the evidence wall
 * has no room) says what this speech pinned, conceded or challenged once that has landed.
 */
export function SpeechView({ seq, message, buffers, view, leaving, thinking, evidenceNote }) {
  const turn = turnFor(seq);
  const agent = AGENTS[turn.agentKey];
  const fullText = buffers.get(seq).text;
  const current = !leaving && view.seq === seq;
  const revealing = current && view.scene === 'speech' && view.phase !== 'holding';
  const allWords = splitWords(fullText);
  const words = revealing ? allWords.slice(0, view.words) : allWords;
  const textRef = useRef(null);
  const { scale, scrolls } = useFitText(textRef, seq, words.join('').length);
  const cut = current ? view.cut : message && !message.complete && !leaving;

  return (
    <m.article
      className={styles.speech}
      style={{ '--name': agent.nameColor }}
      {...(leaving ? leaveAnimation : {})}
      aria-hidden="true"
    >
      {/* The speaker steps into their own light. */}
      <m.span
        className={styles.halo}
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: TAKEOVER.nameIn, duration: LIGHT.halo, ease: EASE_BIG }}
      />
      <div className={styles.nameMask}>
        <m.h2
          className={styles.name}
          data-speaker-name={turn.agentKey}
          initial={{ y: '105%' }}
          animate={{ y: 0 }}
          transition={{ delay: TAKEOVER.nameIn, duration: DUR.big, ease: EASE_BIG }}
        >
          {agent.name}
        </m.h2>
      </div>

      <m.p
        className={styles.role}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: TAKEOVER.speechIn, duration: DUR.small }}
      >
        <span>{agent.title}</span>
        {turn.replyTo.length > 0 && (
          <span className={styles.replies}>
            <span className={styles.strips} aria-hidden="true">
              {turn.replyTo.map((key) => (
                <i key={key} style={{ background: AGENTS[key].color }} />
              ))}
            </span>
            {agent.name} replies to {joinNames(turn.replyTo)}
          </span>
        )}
      </m.p>

      <div
        ref={textRef}
        className={clsx(styles.text, scrolls && styles.scrolls)}
        style={{ '--scale': scale }}
      >
        {thinking && !words.length ? (
          <span className={styles.thinking}>
            {agent.thinking}
          </span>
        ) : (
          <>
            {/* Each word is inked in as it is read out: a short fade, keyed by position so words
                already on screen never replay it. */}
            {words.map((word, i) => (
              <span key={i} className={styles.word}>{word}</span>
            ))}
            {cut && <span className={styles.cut}> (Cut off before finishing.)</span>}
          </>
        )}
      </div>

      <AnimatePresence>
        {evidenceNote && (
          <m.p
            key={evidenceNote}
            className={styles.evidenceNote}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR.small, ease: EASE_SMALL }}
          >
            {evidenceNote}
          </m.p>
        )}
      </AnimatePresence>
      <p className={styles.provider}>{providerLine(message)}</p>
    </m.article>
  );
}

/**
 * When Titan starts speaking, his column grows and the room re-centres it (on phones, his arch too).
 * Instead of jumping, both glide from where they were: their positions are noted while he weighs,
 * and `settle` (called before the first paint of his line) offsets them back and animates to 0.
 */
function useSettleOnSpeak(columnRef, archRef, speaking, reduced) {
  const columnY = useMotionValue(0);
  const archY = useMotionValue(0);
  const before = useRef(null);
  useLayoutEffect(() => {
    if (!speaking && columnRef.current) before.current = [columnRef.current.offsetTop, archRef.current?.offsetTop ?? 0];
  });
  const settle = useCallback(() => {
    const tops = before.current;
    before.current = null;
    if (!tops || reduced) return;
    [
      [columnRef.current, columnY],
      [archRef.current, archY],
    ].forEach(([el, y], i) => {
      if (!el) return;
      const moved = tops[i] - el.offsetTop;
      if (Math.abs(moved) < 4) return;
      y.set(moved);
      el.style.transform = `translateY(${moved}px)`; // now, not on Framer's next frame: no one-frame jump
      animate(y, 0, { duration: DUR.big, ease: EASE_BIG });
    });
  }, [columnRef, archRef, columnY, archY, reduced]);
  return { columnY, archY, settle };
}

/** Titan's line. It tells the dusk view the moment it is laid out, before it is painted. */
function TitanLine({ tokens, words, lineRef, scale, scrolls, onLaidOut }) {
  useLayoutEffect(() => {
    onLaidOut();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <m.blockquote
      className={styles.judgeLine}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DUR.small, ease: EASE_SMALL }}
      aria-hidden="true"
    >
      <p ref={lineRef} className={clsx(styles.judgeText, scrolls && styles.scrolls)} style={{ '--scale': scale }}>
        {tokens.map((word, i) => (
          <span key={i} className={i < words ? styles.word : styles.unsaid}>{word}</span>
        ))}
      </p>
    </m.blockquote>
  );
}

const STATUS_LINES = [
  'Titan is weighing the arguments...',
  'Scoring originality...',
  'Checking feasibility...',
  'Writing improvements...',
];

/**
 * Dusk: the lamps go out, then a spotlight swings across the dark room and finds Titan.
 * His doorway lights up where it lands; status lines change while he deliberates, and he weighs
 * each exhibit on the evidence wall. When his verdict is in, the status gives way to his line
 * (`line`, the start of his summary), inked in word by word (`lineWords` shown so far).
 * The line is aria-hidden: the room's status region reads it out once.
 */
export function DuskView({ judge, leaving, exhibits = [], line = null, lineWords = 0 }) {
  const reduced = useReducedMotion();
  const speaking = Boolean(line);
  const lineRef = useRef(null);
  const lineTokens = line ? splitWords(line) : [];
  // The whole line is laid out from the start (unsaid words are invisible), so it never re-wraps
  // or moves Titan as it grows.
  // The line mounts after the status has faded out: `laidOut` re-measures it then (before paint).
  const [laidOut, setLaidOut] = useState(0);
  const { scale, scrolls } = useFitText(lineRef, speaking ? 'line' : 'status', `${line?.length ?? 0}:${laidOut}`);
  const archRef = useRef(null);
  const columnRef = useRef(null);
  const { columnY, archY, settle } = useSettleOnSpeak(columnRef, archRef, speaking, reduced);
  const [status, setStatus] = useState(0);
  const [lines] = useState(() => [
    STATUS_LINES[0],
    ...exhibits.map((e) => `Weighing Exhibit ${e.letter}...`),
    ...STATUS_LINES.slice(1),
  ]);
  // Start rotating once the text has faded in, so the first line is actually read. Titan stops
  // weighing once he speaks.
  useEffect(() => {
    if (speaking) return undefined;
    let timer;
    const begin = setTimeout(() => {
      timer = setInterval(() => setStatus((i) => (i + 1) % lines.length), PACING.statusLineMs);
    }, reduced ? 0 : DUR.dusk * 1000);
    return () => {
      clearTimeout(begin);
      clearInterval(timer);
    };
  }, [reduced, lines.length, speaking]);
  const provider = judge?.provider ? providerLabel(judge.provider) : null;
  const found = reduced ? 0.3 : SPOTLIGHT.findAt;

  return (
    <m.div className={styles.dusk} {...(leaving ? leaveAnimation : {})}>
      {/* Titan's doorway emerges from the dark as the old room fades, never on top of it. */}
      <m.div
        ref={archRef}
        style={{ y: archY }}
        className={styles.titan}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DUR.big, delay: reduced ? 0 : DUR.dusk * 0.4, ease: EASE_SMALL }}
      >
        <m.span
          className={styles.beam}
          aria-hidden="true"
          initial={reduced ? { opacity: 0 } : { opacity: 0, rotate: SPOTLIGHT.fromDeg }}
          animate={reduced ? { opacity: 1 } : { opacity: [0, 1, 1, 1], rotate: [SPOTLIGHT.fromDeg, SPOTLIGHT.fromDeg, -3, 0] }}
          transition={
            reduced
              ? { duration: 0.4, delay: found }
              : { duration: SPOTLIGHT.sweep, delay: SPOTLIGHT.start, times: [0, 0.15, 0.82, 1], ease: EASE_BIG }
          }
        >
          {/* Dust caught in the beam: only visible inside it (the beam clips its children). */}
          {!reduced && <Motes count={22} rise={220} className={styles.beamMotes} />}
        </m.span>
        <m.span
          className={styles.pool}
          aria-hidden="true"
          initial={{ opacity: 0, scaleX: reduced ? 1 : 0.6 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.5, delay: found, ease: EASE_SMALL }}
        />
        <Arch agentKey="judge" tone="dusk" className={styles.titanArch} label="" />
        <m.span
          className={styles.titanLit}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, delay: found }}
        >
          <Arch agentKey="judge" tone="lit" className={styles.titanArch} label="" />
        </m.span>
      </m.div>
      <m.div
        ref={columnRef}
        style={{ y: columnY }}
        className={clsx(styles.duskText, speaking && styles.duskSpeaking)}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DUR.small, delay: reduced ? 0 : DUR.dusk }}
      >
        <h2 className={styles.duskName}>Titan</h2>
        <p className={styles.duskRole}>The judge</p>
        <div className={clsx(styles.statusBox, speaking && styles.speaking)}>
          <AnimatePresence mode="wait" initial={false}>
            {speaking ? (
              <TitanLine
                key="line"
                tokens={lineTokens}
                words={lineWords}
                lineRef={lineRef}
                scale={scale}
                scrolls={scrolls}
                onLaidOut={() => {
                  settle();
                  setLaidOut((n) => n + 1);
                }}
              />
            ) : (
              <m.p
                key={status}
                className={styles.status}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: DUR.small, ease: EASE_SMALL }}
              >
                {lines[status % lines.length]}
              </m.p>
            )}
          </AnimatePresence>
        </div>
        {provider && (
          <p className={styles.provider}>
            {judge.fallback ? `${providerLabel(judge.fallback.from)} was busy, so Titan is judging on ${provider}.` : `Judging on ${provider}`}
          </p>
        )}
      </m.div>
    </m.div>
  );
}
