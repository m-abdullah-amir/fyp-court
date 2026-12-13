import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { ROUND_LABELS } from '../../lib/agents.js';
import styles from './RoundIndicator.module.css';

const STATUS_TEXT = {
  idle: 'Getting ready',
  connecting: 'The panel is taking their seats...',
  deliberating: 'Titan is deliberating',
  verdict: 'Verdict',
  done: 'Verdict',
  error: 'Stopped',
};

/**
 * "Round 1 of 2 · Opening statements" with a two-step progress pill whose segments fill
 * as the rounds start (and both glow once the panel is done).
 */
export default function RoundIndicator({ status, round }) {
  const debating = status === 'debating';
  const text = debating && round ? `Round ${round} of 2` : STATUS_TEXT[status] ?? '';
  const sub = debating && round ? ROUND_LABELS[round] : null;
  const finished = status === 'deliberating' || status === 'verdict' || status === 'done';

  return (
    <div className={styles.wrap}>
      <div className={styles.steps} aria-hidden="true">
        {[1, 2].map((r) => (
          <span key={r} className={clsx(styles.step, (round >= r || finished) && styles.filled)}>
            <motion.span
              className={styles.fill}
              initial={false}
              animate={{ scaleX: round >= r || finished ? 1 : 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          </span>
        ))}
      </div>
      <div className={styles.label} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={`${text}|${sub}`}
            className={styles.labelInner}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
          >
            <span className={styles.round}>{text}</span>
            {sub && <span className={styles.sub}>{sub}</span>}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}
