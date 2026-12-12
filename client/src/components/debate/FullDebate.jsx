import { useId, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, MessagesSquare } from 'lucide-react';
import Transcript from './Transcript.jsx';
import styles from './FullDebate.module.css';

/**
 * "Show the full debate" accordion under a verdict. Collapsed on screen, but always printed,
 * so the PDF has the whole transcript.
 */
export default function FullDebate({ messages, rounds, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <section className={styles.wrap} aria-label="Full debate">
      <button
        type="button"
        className={`${styles.accordion} no-print`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.label}>
          <MessagesSquare size={18} aria-hidden="true" />
          {open ? 'Hide the full debate' : 'Show the full debate'}
        </span>
        <span className={styles.side}>
          <span className={styles.count}>{messages.length} messages</span>
          <ChevronDown size={18} aria-hidden="true" className={open ? styles.chevronOpen : undefined} />
        </span>
      </button>
      <h2 className={`print-only ${styles.printTitle}`}>The full debate</h2>
      <div id={id} className={open ? undefined : styles.collapsed}>
        <motion.div
          key={String(open)}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <Transcript messages={messages} rounds={rounds} />
        </motion.div>
      </div>
    </section>
  );
}
