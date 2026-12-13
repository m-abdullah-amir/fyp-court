import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import clsx from 'clsx';
import Arch from '../courtyard/Arch.jsx';
import { AGENTS, joinNames, providerLabel, turnFor } from '../../lib/agents.js';
import { splitWords } from '../../hooks/useDebatePlayer.js';
import { useFitText } from '../../hooks/useRoomControls.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { DUR, EASE_BIG, EASE_SMALL, PACING, SPOTLIGHT, TAKEOVER } from '../../lib/motion.js';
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
 * text is announced once by the room's log.
 */
export function SpeechView({ seq, message, buffers, view, leaving, thinking }) {
  const turn = turnFor(seq);
  const agent = AGENTS[turn.agentKey];
  const fullText = buffers.get(seq).text;
  const current = !leaving && view.seq === seq;
  const revealing = current && view.scene === 'speech' && view.phase !== 'holding';
  const text = revealing ? splitWords(fullText).slice(0, view.words).join('') : fullText;
  const textRef = useRef(null);
  const { scale, scrolls } = useFitText(textRef, seq, text.length);
  const cut = current ? view.cut : message && !message.complete && !leaving;

  return (
    <m.article className={styles.speech} {...(leaving ? leaveAnimation : {})} aria-hidden="true">
      <div className={styles.nameMask}>
        <m.h2
          className={styles.name}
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
        {thinking && !text ? (
          <span className={styles.thinking}>
            {agent.thinking}
          </span>
        ) : (
          <>
            {text}
            {cut && <span className={styles.cut}> (Cut off before finishing.)</span>}
          </>
        )}
      </div>

      <p className={styles.provider}>{providerLine(message)}</p>
    </m.article>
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
 * His doorway lights up where it lands; status lines change while he deliberates.
 */
export function DuskView({ judge, leaving }) {
  const reduced = useReducedMotion();
  const [line, setLine] = useState(0);
  // Start rotating once the text has faded in, so the first line is actually read.
  useEffect(() => {
    let timer;
    const begin = setTimeout(() => {
      timer = setInterval(() => setLine((i) => (i + 1) % STATUS_LINES.length), PACING.statusLineMs);
    }, reduced ? 0 : DUR.dusk * 1000);
    return () => {
      clearTimeout(begin);
      clearInterval(timer);
    };
  }, [reduced]);
  const provider = judge?.provider ? providerLabel(judge.provider) : null;
  const found = reduced ? 0.3 : SPOTLIGHT.findAt;

  return (
    <m.div className={styles.dusk} {...(leaving ? leaveAnimation : {})}>
      <div className={styles.titan}>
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
        />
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
      </div>
      <m.div
        className={styles.duskText}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DUR.small, delay: reduced ? 0 : DUR.dusk }}
      >
        <h2 className={styles.duskName}>Titan</h2>
        <p className={styles.duskRole}>The judge</p>
        <div className={styles.statusBox}>
          <AnimatePresence mode="wait" initial={false}>
            <m.p
              key={line}
              className={styles.status}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: DUR.small, ease: EASE_SMALL }}
            >
              {STATUS_LINES[line]}
            </m.p>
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
