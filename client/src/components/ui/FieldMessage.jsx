import { AnimatePresence, m } from 'framer-motion';
import { CircleAlert } from 'lucide-react';
import styles from './Field.module.css';

/** The line under a field: an error that slides in, or a hint, plus an optional counter. */
export default function FieldMessage({ id, error, hint, counter }) {
  return (
    <div className={styles.messageRow}>
      <AnimatePresence mode="wait" initial={false}>
        {error ? (
          <m.span
            key="error"
            id={id}
            className={styles.error}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <CircleAlert size={16} aria-hidden="true" />
            {error}
          </m.span>
        ) : hint ? (
          <m.span key="hint" id={id} className={styles.hint} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {hint}
          </m.span>
        ) : null}
      </AnimatePresence>
      {counter}
    </div>
  );
}
