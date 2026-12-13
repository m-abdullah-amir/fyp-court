import { useState } from 'react';
import clsx from 'clsx';
import styles from './Motes.module.css';

function makeMotes(count, rise) {
  return Array.from({ length: count }, () => {
    const duration = 16 + Math.random() * 14;
    return {
      left: `${4 + Math.random() * 92}%`,
      top: `${18 + Math.random() * 74}%`,
      size: 2 + Math.round(Math.random() * 2),
      duration: `${duration.toFixed(1)}s`,
      delay: `${(-Math.random() * duration).toFixed(1)}s`, // already mid-drift on the first frame
      drift: `${Math.round((Math.random() - 0.5) * 90)}px`,
      rise: `${-rise}px`,
      peak: (0.35 + Math.random() * 0.45).toFixed(2),
    };
  });
}

/**
 * Dust drifting up through lamplight: a few warm specks rising slowly and wandering sideways.
 * Pure CSS loops on transform and opacity; hidden with reduced motion. Decorative only.
 */
export default function Motes({ count = 18, rise = 150, className }) {
  const [motes] = useState(() => makeMotes(count, rise));
  return (
    <span className={clsx(styles.motes, className)} aria-hidden="true">
      {motes.map((p, i) => (
        <i
          key={i}
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            animationDuration: p.duration,
            animationDelay: p.delay,
            '--drift': p.drift,
            '--rise': p.rise,
            '--peak': p.peak,
          }}
        />
      ))}
    </span>
  );
}
