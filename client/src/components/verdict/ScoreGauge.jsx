import { useEffect, useId, useRef, useState } from 'react';
import { animate, AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { fypLabel, scoreColor, scoreHex } from '../../lib/format.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { spring } from '../../lib/motion.js';
import styles from './ScoreGauge.module.css';

const R = 42;
const CIRC = 2 * Math.PI * R;
const ARC = CIRC * 0.75; // 270 degree arc

/**
 * SVG ring (270°) that draws with stroke-dashoffset while a mono number counts up (1.8 s, ease-out).
 * Colour by score; 80+ fires a small confetti burst (skipped under reduced motion).
 * `start` lets the parent delay the animation (e.g. until scrolled into view).
 */
export default function ScoreGauge({
  score,
  size = 220,
  start = true,
  duration = 1.8,
  delay = 0,
  celebrate = false,
  showLabel = true,
  label,
  onDone,
  className,
}) {
  const reduced = useReducedMotion();
  const gradId = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [display, setDisplay] = useState(reduced ? score : 0);
  const [done, setDone] = useState(reduced);
  const firedRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const target = ARC * (1 - Math.max(0, Math.min(100, score)) / 100);
  const color = scoreColor(score);
  const hex = scoreHex(score);

  useEffect(() => {
    if (!start) return undefined;
    if (reduced) {
      setDisplay(score);
      setDone(true);
      onDoneRef.current?.();
      return undefined;
    }
    setDone(false);
    const controls = animate(0, score, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
      onComplete: () => {
        setDone(true);
        onDoneRef.current?.();
      },
    });
    return () => controls.stop();
  }, [start, score, duration, delay, reduced]);

  // Confetti for excellent ideas: loaded on demand so it never weighs down the landing bundle.
  useEffect(() => {
    if (!done || !celebrate || reduced || score < 80 || firedRef.current) return;
    firedRef.current = true;
    import('canvas-confetti').then(({ default: confetti }) => {
      confetti({
        particleCount: 60,
        spread: 70,
        startVelocity: 38,
        origin: { y: 0.45 },
        colors: ['#7C5CFF', '#22D3EE', '#34D399', '#F5C76A', '#A78BFA'],
        disableForReducedMotion: true,
      });
    });
  }, [done, celebrate, reduced, score]);

  const text = label ?? fypLabel(score);

  return (
    <div
      className={clsx(styles.gauge, className)}
      style={{ '--gauge-size': `${size}px`, '--score-color': color }}
      role="img"
      aria-label={`Score ${score} out of 100: ${text}`}
    >
      <svg viewBox="0 0 100 100" className={styles.svg} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor={hex} stopOpacity=".75" />
            <stop offset=".6" stopColor={hex} />
            <stop offset="1" stopColor="#ffffff" stopOpacity=".95" />
          </linearGradient>
        </defs>
        <circle
          cx="50" cy="50" r={R}
          className={styles.track}
          strokeDasharray={`${ARC} ${CIRC}`}
          transform="rotate(135 50 50)"
        />
        <motion.circle
          cx="50" cy="50" r={R}
          className={styles.progress}
          stroke={`url(#${gradId})`}
          strokeDasharray={`${ARC} ${CIRC}`}
          transform="rotate(135 50 50)"
          initial={{ strokeDashoffset: reduced ? target : ARC }}
          animate={{ strokeDashoffset: start ? target : ARC }}
          transition={{ duration: reduced ? 0 : duration, delay, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className={styles.center}>
        <span className={styles.number}>{display}</span>
        <span className={styles.outOf}>/ 100</span>
      </div>
      {showLabel && (
        <div className={styles.labelSlot}>
          <AnimatePresence>
            {done && (
              <motion.span
                className={styles.label}
                initial={{ opacity: 0, scale: 0.85, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: spring }}
              >
                {text}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
