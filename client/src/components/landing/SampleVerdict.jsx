import { useEffect, useState } from 'react';
import { animate, motion, useAnimationControls } from 'framer-motion';
import SectionHeading from './SectionHeading.jsx';
import { AGENTS } from '../../lib/agents.js';
import { fypLabel } from '../../lib/format.js';
import { DISCLAIMER } from '../../lib/site.js';
import { useInView } from '../../hooks/useInView.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { SPARKS, VERDICT } from '../../lib/motion.js';
import styles from './SampleVerdict.module.css';

// A sample verdict for "Campus lost and found portal". It looks exactly like a real one.
const SAMPLE = {
  title: 'Campus lost and found portal',
  score: 76,
  previous: 64,
  summary:
    'A real problem every student has felt. Image matching and a measured pilot are what lift it from a noticeboard to a strong final year project.',
  landed: [
    { key: 'advocate', text: 'Everyone has lost something on campus, so the demo lands at once.' },
    { key: 'skeptic', text: 'Without image matching, it is a noticeboard with a login.' },
    { key: 'engineer', text: 'Buildable in two semesters if the matching model is pretrained.' },
  ],
  rows: [
    { label: 'Originality', score: 12, max: 20, reason: 'Lost and found boards exist; image matching is the fresh part.' },
    { label: 'Problem relevance', score: 17, max: 20, reason: 'Every campus has the problem, and the users are easy to reach.' },
    { label: 'Technical depth', score: 18, max: 25, reason: 'Similarity search adds real substance beyond forms and lists.' },
    { label: 'Feasibility', score: 17, max: 20, reason: 'Familiar stack, no hardware, data you can collect on campus.' },
    { label: 'Scope and evaluation', score: 12, max: 15, reason: 'Needs a match-accuracy target and a one-month pilot.' },
  ],
  improvements: [
    { title: 'Add image-similarity matching', impact: 'High impact' },
    { title: 'Measure items returned within 7 days', impact: 'Medium impact' },
    { title: 'Pilot it with campus security for a month', impact: 'Medium impact' },
  ],
};

function bandVar(score) {
  if (score >= 80) return 'var(--band-top)';
  if (score >= 65) return 'var(--band-good)';
  if (score >= 45) return 'var(--band-mid)';
  return 'var(--band-low)';
}

// Fixed spark directions, so the burst looks the same every time.
const SPARK_LIST = Array.from({ length: SPARKS.count }, (_, i) => {
  const angle = (i / SPARKS.count) * Math.PI * 2 + (i % 2) * 0.22;
  const dist = SPARKS.distance[0] + ((i * 37) % (SPARKS.distance[1] - SPARKS.distance[0]));
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.7, size: 3 + (i % 3) };
});

/**
 * The one sample verdict on the landing page. When it scrolls into view it plays like the real thing:
 * the score counts up, the stamp slams down with a shake and sparks, then the marking rows fill.
 * With reduced motion everything is shown at once.
 */
export default function SampleVerdict() {
  const reduced = useReducedMotion();
  const [ref, inView] = useInView({ threshold: 0.6 }); // starts when the score itself is on screen
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState('idle'); // idle, counting, stamped
  const sheet = useAnimationControls();
  const band = bandVar(SAMPLE.score);

  useEffect(() => {
    if (!inView || reduced) return undefined;
    setPhase('counting');
    let timer;
    const counter = animate(0, SAMPLE.score, {
      duration: VERDICT.scoreCountMs / 1000,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setShown(Math.round(v)),
      onComplete: () => {
        timer = setTimeout(() => {
          setPhase('stamped');
          sheet.start({
            x: [0, -VERDICT.shakePx, VERDICT.shakePx, -VERDICT.shakePx / 2, VERDICT.shakePx / 2, 0],
            transition: { duration: 0.32, delay: VERDICT.stamp },
          });
        }, VERDICT.holdBeforeStampMs);
      },
    });
    return () => {
      counter.stop();
      clearTimeout(timer);
    };
  }, [inView, reduced, sheet]);

  const done = reduced || phase === 'stamped';
  const digits = String(reduced ? SAMPLE.score : shown).padStart(2, ' ').split('');
  const delta = SAMPLE.score - SAMPLE.previous;

  return (
    <section id="verdict" className={styles.section} aria-labelledby="verdict-title">
      <div className="container">
        <SectionHeading
          id="verdict-title"
          kicker="What you get"
          title="A verdict you can act on"
          text="Titan reads the whole debate, then marks your idea the way a supervisor would: five categories, honest reasons and the fixes that matter most."
        />

        <motion.article className={styles.sheet} animate={sheet} aria-label="Sample verdict">
          <header className={styles.head}>
            <span className={styles.titanArch} aria-hidden="true">T</span>
            <div>
              <p className={styles.by}>Titan’s verdict</p>
              <p className={styles.sample}>Sample debate</p>
            </div>
          </header>
          <h3 className={styles.ideaTitle}>{SAMPLE.title}</h3>

          <div className={styles.columns}>
            <div className={styles.left}>
              <div ref={ref} className={styles.scoreRow}>
                <p className={styles.score}>
                  <span className="sr-only">{SAMPLE.score} out of 100</span>
                  <span className={styles.digits} aria-hidden="true">
                    {digits.map((d, i) => (
                      // Fixed-width slots: the number never jitters while it counts.
                      <span key={i} className={styles.slot}>{d}</span>
                    ))}
                  </span>
                  <span className={styles.outOf} aria-hidden="true">/100</span>
                </p>
                <div className={styles.stampWrap}>
                  <motion.p
                    className={styles.stamp}
                    style={{ '--band': band }}
                    initial={false}
                    animate={done ? { opacity: 1, scale: 1, rotate: -4 } : { opacity: 0, scale: 1.6, rotate: -8 }}
                    transition={{ duration: reduced ? 0 : VERDICT.stamp, ease: [0.55, 0, 1, 0.45] }}
                  >
                    {fypLabel(SAMPLE.score)}
                  </motion.p>
                  {phase === 'stamped' && !reduced && (
                    <span className={styles.sparks} aria-hidden="true">
                      {SPARK_LIST.map((s, i) => (
                        <motion.span
                          key={i}
                          className={styles.spark}
                          style={{ width: s.size, height: s.size }}
                          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                          animate={{ x: s.x, y: s.y, opacity: 0, scale: 0.4 }}
                          transition={{ duration: SPARKS.duration, delay: VERDICT.stamp, ease: [0.16, 1, 0.3, 1] }}
                        />
                      ))}
                    </span>
                  )}
                </div>
              </div>
              <p className={styles.delta}>+{delta} since your last run</p>
              <p className={styles.summary}>{SAMPLE.summary}</p>

              <h4 className={styles.subhead}>Where the panel landed</h4>
              <ul className={styles.landed}>
                {SAMPLE.landed.map((l) => (
                  <li key={l.key} style={{ '--name': `var(--name-${l.key})` }}>
                    <span className={styles.landedName}>{AGENTS[l.key].name}</span>
                    <span>{l.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={styles.right}>
              <h4 className={styles.subhead}>Marking sheet</h4>
              <ol className={styles.rows}>
                {SAMPLE.rows.map((row, i) => (
                  <li key={row.label} className={styles.row}>
                    <div className={styles.rowTop}>
                      <span className={styles.rowLabel}>{row.label}</span>
                      <span className={styles.rowScore}>
                        {row.score}/{row.max}
                      </span>
                    </div>
                    <span className={styles.track} aria-hidden="true">
                      <motion.span
                        className={styles.fill}
                        initial={false}
                        animate={{ scaleX: done ? row.score / row.max : 0 }}
                        transition={{
                          duration: reduced ? 0 : 0.6,
                          delay: reduced ? 0 : VERDICT.stamp + 0.3 + (i * VERDICT.rowStaggerMs) / 1000,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      />
                    </span>
                    <p className={styles.reason}>{row.reason}</p>
                  </li>
                ))}
              </ol>

              <h4 className={styles.subhead}>How to improve</h4>
              <ul className={styles.improve}>
                {SAMPLE.improvements.map((imp) => (
                  <li key={imp.title}>
                    <span className={styles.box} aria-hidden="true" />
                    <span className={styles.impTitle}>{imp.title}</span>
                    <span className={styles.impact}>{imp.impact}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className={styles.disclaimer}>{DISCLAIMER}</p>
        </motion.article>
      </div>
    </section>
  );
}
