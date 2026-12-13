import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import TranscriptList from '../verdict/TranscriptList.jsx';
import styles from './FullDebate.module.css';

/**
 * The transcript accordion under a verdict. Collapsed on screen, but always printed, so the PDF
 * has the whole debate. `entries`: see TranscriptList.
 */
export default function FullDebate({ entries, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <section className={styles.wrap} aria-label="Transcript">
      <button
        type="button"
        className={`${styles.accordion} no-print`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{open ? 'Hide the transcript' : 'Read the whole debate'}</span>
        <span className={styles.side}>
          <span className={styles.count}>{entries.length} speeches</span>
          <ChevronDown size={20} aria-hidden="true" className={open ? styles.chevronOpen : styles.chevron} />
        </span>
      </button>
      <h2 className={`print-only ${styles.printTitle}`}>The debate</h2>
      <div id={id} className={open ? styles.body : `${styles.body} ${styles.collapsed}`}>
        <TranscriptList entries={entries} empty="No speeches were saved for this debate." />
      </div>
    </section>
  );
}
