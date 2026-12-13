import { useState } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { EASE_BIG, EASE_SMALL, WIPE } from '../../lib/motion.js';
import styles from './PageTransition.module.css';

// The first page of a visit appears at once (it has its own entrance); every later page change wipes.
let firstPage = true;

/**
 * Wraps a route inside AnimatePresence (mode="wait").
 * Leaving: a lit arch grows from a small doorway at the bottom of the screen until it covers the page.
 * Arriving: the arch is still covering, and dissolves into the new page.
 * Reduced motion: a plain crossfade.
 */
export default function PageTransition({ children, className }) {
  const reduced = useReducedMotion();
  const [isFirst] = useState(() => {
    const first = firstPage;
    firstPage = false;
    return first;
  });

  const cover = reduced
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
    <motion.div className={className} style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }} exit={{ opacity: 1 }}>
      {children}
      <motion.div className={styles.wipe} aria-hidden="true" {...cover} />
    </motion.div>
  );
}
