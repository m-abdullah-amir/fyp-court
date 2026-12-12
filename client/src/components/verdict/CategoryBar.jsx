import { useId, useState } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { useInView } from '../../hooks/useInView.js';
import { scoreColor } from '../../lib/format.js';
import { EASE_OUT } from '../../lib/motion.js';
import styles from './CategoryBar.module.css';

/**
 * "Originality  14 / 20" with a thin track whose gradient fill grows (scaleX, 900 ms) when it
 * scrolls into view, staggered 120 ms by `index`. The one-line reason shows on hover, focus or tap.
 */
export default function CategoryBar({ label, score, max, reason, index = 0, start = true }) {
  const [ref, inView] = useInView();
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const pct = max ? Math.max(0, Math.min(1, score / max)) : 0;
  const color = scoreColor(pct * 100);
  const go = start && inView;

  return (
    <div
      ref={ref}
      className={clsx(styles.bar, open && styles.open)}
      style={{ '--bar-color': color }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
    >
      <button
        type="button"
        className={styles.head}
        aria-expanded={open}
        aria-describedby={reason ? tipId : undefined}
        onClick={() => setOpen((o) => !o)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>
          <b>{score}</b> / {max}
        </span>
      </button>
      <div className={styles.track} aria-hidden="true">
        <motion.span
          className={styles.fill}
          style={{ originX: 0 }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: go ? pct : 0 }}
          transition={{ duration: 0.9, delay: index * 0.12, ease: EASE_OUT }}
        />
      </div>
      {reason && (
        <p id={tipId} role="tooltip" className={styles.tip}>
          {reason}
        </p>
      )}
    </div>
  );
}
