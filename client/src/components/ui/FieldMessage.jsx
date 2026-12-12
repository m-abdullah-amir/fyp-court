import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert } from 'lucide-react';
import styles from './Field.module.css';

/** The line under a field: an error that slides in, or a hint, plus an optional counter. */
export default function FieldMessage({ id, error, hint, counter }) {
  return (
    <div className={styles.messageRow}>
      <AnimatePresence mode="wait" initial={false}>
        {error ? (
          <motion.span
            key="error"
            id={id}
            className={styles.error}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <CircleAlert size={14} aria-hidden="true" />
            {error}
          </motion.span>
        ) : hint ? (
          <motion.span key="hint" id={id} className={styles.hint} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {hint}
          </motion.span>
        ) : null}
      </AnimatePresence>
      {counter}
    </div>
  );
}
