import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import clsx from 'clsx';
import { fypLabel, scoreBand } from '../../lib/format.js';
import { DOCKET, EASE_SMALL } from '../../lib/motion.js';
import styles from './HeroDocket.module.css';

// Sample cases, scored the way Titan scores (decent ideas 50 to 68, 80+ is rare).
const CASES = [
  { title: 'Crop Disease Detection for Local Farmers', domain: 'AI/ML', score: 71 },
  { title: 'AI Study Buddy for Exam Preparation', domain: 'Education', score: 42 },
  { title: 'Sign Language Translator Glove', domain: 'IoT', score: 82 },
  { title: 'Blockchain Degree Verification', domain: 'Blockchain', score: 53 },
];

const STAMP_EASE = [0.34, 1.56, 0.64, 1]; // lands with a small bounce, like a rubber stamp

/** Counts from 0 up to `target` (ease-out), or shows it at once. */
function useCountUp(target, play) {
  const [value, setValue] = useState(play ? 0 : target);
  useEffect(() => {
    if (!play) return undefined;
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / DOCKET.countMs);
      setValue(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, play]);
  return value;
}

const swap = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: DOCKET.swap, ease: EASE_SMALL },
};

function SampleCase({ c, index, play }) {
  const value = useCountUp(c.score, play);
  const label = fypLabel(c.score);
  return (
    <m.div className={styles.case} {...swap}>
      <div className={styles.info}>
        <p className={styles.meta}>Case {String(index + 1).padStart(2, '0')} · {c.domain}</p>
        <p className={styles.title}>{c.title}</p>
      </div>
      <div className={styles.verdict}>
        <p className={styles.score}>
          <span className={styles.digits} aria-hidden="true">{value}</span>
          <span className={styles.outOf} aria-hidden="true">/100</span>
          <span className="sr-only">{c.score} out of 100</span>
        </p>
        <m.span
          className={clsx(styles.stamp, styles[`band_${scoreBand(c.score)}`])}
          initial={play ? { opacity: 0, scale: 1.45, rotate: -10 } : false}
          animate={{ opacity: 1, scale: 1, rotate: -5 }}
          transition={{ duration: DOCKET.stamp, delay: play ? DOCKET.countMs / 1000 : 0, ease: STAMP_EASE }}
        >
          {label}
        </m.span>
      </div>
    </m.div>
  );
}

function YourCase({ title }) {
  return (
    <m.div className={styles.case} {...swap}>
      <div className={styles.info}>
        <p className={clsx(styles.meta, styles.metaYours)}>Next case · yours</p>
        <p className={styles.title}>{title}</p>
      </div>
      <div className={styles.verdict}>
        <p className={styles.score}>
          <span className={clsx(styles.digits, styles.digitsPending)} aria-hidden="true">?</span>
          <span className={styles.outOf} aria-hidden="true">/100</span>
        </p>
        <span className={clsx(styles.stamp, styles.pending)}>Awaiting verdict</span>
      </div>
    </m.div>
  );
}

/**
 * "The docket" under the hero's title box: sample cases go by one at a time, each score counting up
 * before its stamp lands. Typing a title puts the student's own case next ("Awaiting verdict").
 * The lamps pick a case (and stop the rotation); hovering pauses it; it stops by itself after
 * DOCKET.passes rounds, and never moves with reduced motion. The timer is the CSS run line along
 * the bottom: its animation ending moves to the next case, so hover and an off-screen hero
 * (which pauses every animation) pause it for free. `compact` is the shorter slip for shorter screens.
 */
export default function HeroDocket({ title = '', reduced = false, compact = false, className }) {
  const yours = title.trim().replace(/\s+/g, ' ');
  const [index, setIndex] = useState(0);
  const [advances, setAdvances] = useState(0);
  const [manual, setManual] = useState(false); // a lamp was pressed: no more rotation
  const [pinned, setPinned] = useState(null); // a sample picked while the student's own case is up

  // A changed title brings the student's case back to the front.
  const [seenTitle, setSeenTitle] = useState(yours);
  if (seenTitle !== yours) {
    setSeenTitle(yours);
    setPinned(null);
  }

  const showYours = Boolean(yours) && pinned === null;
  const shown = showYours ? null : (pinned ?? index);
  const rotating = !reduced && !manual && !yours && advances < CASES.length * DOCKET.passes;

  function next(e) {
    if (e.target !== e.currentTarget) return;
    setIndex((i) => (i + 1) % CASES.length);
    setAdvances((n) => n + 1);
  }

  function pick(i) {
    setManual(true);
    setIndex(i);
    if (yours) setPinned(i);
  }

  return (
    <m.div
      className={clsx(styles.docket, compact && styles.compact, className)}
      role="group"
      aria-labelledby="docket-label"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DOCKET.enter, ease: EASE_SMALL }}
    >
      <div className={styles.top}>
        <p id="docket-label" className={styles.label}>
          The docket <span className={styles.labelNote}>{showYours ? '· your case is next' : '· sample cases'}</span>
        </p>
        <div className={styles.lamps}>
          {CASES.map((c, i) => (
            <button
              key={c.title}
              type="button"
              className={styles.lampButton}
              aria-pressed={shown === i}
              aria-label={`Sample case ${i + 1}: ${c.title}`}
              onClick={() => pick(i)}
            >
              <i className={styles.lamp} data-on={shown === i ? '' : undefined} />
            </button>
          ))}
          {yours && (
            <button
              type="button"
              className={styles.lampButton}
              aria-pressed={showYours}
              aria-label="Your case"
              onClick={() => setPinned(null)}
            >
              <i className={clsx(styles.lamp, styles.lampYours)} data-on={showYours ? '' : undefined} />
            </button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {showYours ? (
          <YourCase key="yours" title={yours} />
        ) : (
          <SampleCase key={shown} c={CASES[shown]} index={shown} play={!reduced} />
        )}
      </AnimatePresence>

      {rotating && (
        <span
          key={`run-${advances}`}
          className={styles.run}
          style={{ animationDuration: `${DOCKET.caseMs}ms` }}
          onAnimationEnd={next}
          aria-hidden="true"
        />
      )}
    </m.div>
  );
}
