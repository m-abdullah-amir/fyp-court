import { useMemo } from 'react';
import clsx from 'clsx';
import styles from './Fireflies.module.css';

// Fixed pseudo-random flight paths, so a scene looks the same on every visit (and in screenshots).
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Fireflies over the courtyard floor: warm specks that wander slowly and glow on and off.
 * Pure CSS (transform and opacity); decorative, and hidden with reduced motion.
 * The parent sets the area they fly in (this fills it).
 */
export default function Fireflies({ count = 8, seed = 7, className }) {
  const flies = useMemo(() => {
    const r = seeded(seed);
    const leg = () => `${Math.round((r() - 0.5) * 90)}px`;
    return Array.from({ length: count }, () => {
      const wander = 10 + r() * 9;
      const blink = 2.4 + r() * 2.6;
      return {
        x: `${(r() * 100).toFixed(1)}%`,
        y: `${(r() * 100).toFixed(1)}%`,
        path: { '--x1': leg(), '--y1': leg(), '--x2': leg(), '--y2': leg(), '--x3': leg(), '--y3': leg() },
        wander: `${wander.toFixed(1)}s`,
        wanderDelay: `${(-r() * wander).toFixed(1)}s`,
        blink: `${blink.toFixed(1)}s`,
        blinkDelay: `${(-r() * blink).toFixed(1)}s`,
        size: r() > 0.6 ? 6 : 4,
      };
    });
  }, [count, seed]);

  return (
    <span className={clsx(styles.flies, className)} aria-hidden="true">
      {flies.map((f, i) => (
        <i
          key={i}
          style={{ left: f.x, top: f.y, animationDuration: f.wander, animationDelay: f.wanderDelay, ...f.path }}
        >
          <b style={{ width: f.size, height: f.size, animationDuration: f.blink, animationDelay: f.blinkDelay }} />
        </i>
      ))}
    </span>
  );
}
