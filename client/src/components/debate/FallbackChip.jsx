import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Shuffle } from 'lucide-react';
import { providerLabel } from '../../lib/agents.js';
import styles from './FallbackChip.module.css';

const VISIBLE_MS = 3000;

/** "Gemini busy, switched to Groq": appears in the bubble header when a fallback happens, fades after 3 s. */
export default function FallbackChip({ fallback }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!fallback) return undefined;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [fallback]);

  return (
    <AnimatePresence>
      {visible && fallback && (
        <motion.span
          className={styles.chip}
          initial={{ opacity: 0, scale: 0.9, x: -4 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.25 }}
          role="status"
        >
          <Shuffle size={12} aria-hidden="true" />
          {providerLabel(fallback.from)} busy, switched to {providerLabel(fallback.to)}
        </motion.span>
      )}
    </AnimatePresence>
  );
}
