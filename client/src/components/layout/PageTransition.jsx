import { useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { doorCovers, useDoor } from '../../lib/door.js';
import { EASE_BIG, EASE_SMALL, WIPE } from '../../lib/motion.js';
import styles from './PageTransition.module.css';

// The first page of a visit appears at once (it has its own entrance); every later page change wipes.
let firstPage = true;

/**
 * Wraps a route inside AnimatePresence (mode="wait").
 * Leaving: a lit arch grows from a small doorway at the bottom of the screen until it covers the page.
 * Arriving: the arch is still covering, and dissolves into the new page.
 * Reduced motion: a plain crossfade.
 * Behind the door (New debate to Debate Room) there is no wipe: the door already covers the screen.
 */
export default function PageTransition({ children, className }) {
  const reduced = useReducedMotion();
  const { phase } = useDoor(); // re-render when the door opens, so a page leaving behind it skips its wipe
  const behindDoor = phase === 'opening';
  const [isFirst] = useState(() => {
    const first = firstPage || doorCovers();
    firstPage = false;
    return first;
  });

  // After a page change, keyboard and screen reader users start at the new page's heading,
  // unless the page already put focus somewhere itself (a form field, a dialog).
  const rootRef = useRef(null);
  useEffect(() => {
    if (isFirst) return undefined;
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== document.body && document.contains(active)) return;
      const target = rootRef.current?.querySelector('h1') ?? document.getElementById('main');
      if (!target) return;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [isFirst]);

  const cover = behindDoor
    ? { initial: false, animate: { opacity: 0 }, exit: { opacity: 0, transition: { duration: 0 } } }
    : reduced
    ? {
        initial: isFirst ? false : { opacity: 1 },
        animate: { opacity: 0, transition: { duration: 0.2 } },
        exit: { opacity: 1, transition: { duration: 0.2 } },
      }
    : {
        initial: isFirst ? false : { opacity: 1, scale: 1 },
        animate: { opacity: 0, scale: 1, transition: { duration: WIPE.reveal, ease: EASE_SMALL, delay: 0.05 } },
        exit: {
          opacity: [1, 1],
          scale: [WIPE.fromScale, 1],
          transition: { duration: WIPE.cover, ease: EASE_BIG },
        },
      };

  return (
    <m.div
      ref={rootRef}
      className={className}
      style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}
      exit={{ opacity: 1, transition: { duration: behindDoor ? 0 : 0.3 } }}
    >
      {children}
      <m.div className={styles.wipe} aria-hidden="true" {...cover} />
    </m.div>
  );
}
