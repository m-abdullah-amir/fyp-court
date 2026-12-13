import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import Logo from '../ui/Logo.jsx';
import Fireflies from '../courtyard/Fireflies.jsx';
import Motes from '../courtyard/Motes.jsx';
import ShootingStars from '../courtyard/ShootingStars.jsx';
import { AGENTS } from '../../lib/agents.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { EASE_SMALL } from '../../lib/motion.js';
import styles from './AuthLayout.module.css';

/** Questions the panel really asks, one at a time in a lit doorway. */
const QUESTIONS = [
  { agent: 'skeptic', text: AGENTS.skeptic.question },
  { agent: 'advocate', text: AGENTS.advocate.question },
  { agent: 'engineer', text: AGENTS.engineer.question },
  { agent: 'judge', text: AGENTS.judge.question },
];
const ROTATE_MS = 5200;

// A few fixed stars over the doorway (deterministic, so the panel never jumps between renders).
const STARS = [
  [8, 9, 2], [19, 22, 1], [31, 6, 2], [44, 15, 1], [57, 8, 2], [69, 19, 1], [82, 7, 2], [91, 17, 1],
  [13, 34, 1], [88, 31, 2], [26, 41, 1], [76, 38, 1],
];

/**
 * Login and signup: half a night panel (a panelist's question in a lit arch), half the form.
 * Phones show the form only.
 */
export default function AuthLayout({ children }) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduced) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % QUESTIONS.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [reduced]);

  const q = QUESTIONS[i];
  const agent = AGENTS[q.agent];

  return (
    <div className={styles.layout}>
      <aside
        className={styles.night}
        aria-hidden="true"
        style={{ '--room': `var(--room-${q.agent})`, '--name': `var(--name-${q.agent})` }}
      >
        <div className={styles.sky}>
          {STARS.map(([x, y, s]) => (
            <i key={`${x}-${y}`} className={styles.star} style={{ left: `${x}%`, top: `${y}%`, '--s': `${s}px`, '--d': `${(x * 37) % 5}s` }} />
          ))}
          <ShootingStars />
        </div>
        <p className={styles.overheard}>Overheard at the panel</p>
        <div className={styles.doorway}>
          <span className={styles.glow} />
          <div className={styles.arch}>
            <span className={styles.initial}>{agent.initial}</span>
            <AnimatePresence mode="wait" initial={false}>
              <m.figure
                key={i}
                className={styles.quote}
                initial={{ opacity: 0, y: reduced ? 0 : 12 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_SMALL } }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
              >
                <blockquote className={styles.question}>{q.text}</blockquote>
                <figcaption className={styles.who}>
                  {agent.name}, {agent.title.toLowerCase()}
                </figcaption>
              </m.figure>
            </AnimatePresence>
          </div>
          <span className={styles.spill} />
          {/* Dust in the doorway's light. */}
          <Motes count={10} rise={160} className={styles.motes} />
        </div>
        <Fireflies count={6} seed={41} className={styles.fireflies} />
        <span className={styles.floor} />
      </aside>

      <div className={styles.formSide}>
        <header className={styles.top}>
          <Link to="/" aria-label="FYP Debate Panel home" className={styles.home}><Logo /></Link>
        </header>
        <main id="main" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
