import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import clsx from 'clsx';
import Arch from '../courtyard/Arch.jsx';
import { STATUS_LABELS, noteFor } from '../../lib/evidence.js';
import { EASE_SMALL, EVIDENCE } from '../../lib/motion.js';
import styles from './TitanWatch.module.css';

/**
 * Titan, up in the room while the three argue: his lit doorway, "is listening", and a small meter
 * that moves while a speech is being read out. When an exhibit lands on the evidence wall he notes it
 * for a moment ("noted Exhibit B"). `compact` (small screens) also carries the wall itself, as three
 * small slips beside his name.
 */
export default function TitanWatch({ scene, active, lastLanded, compact = false, exhibits = [] }) {
  const [note, setNote] = useState(null);

  useEffect(() => {
    if (!lastLanded) return undefined;
    setNote(noteFor(lastLanded));
    const timer = setTimeout(() => setNote(null), EVIDENCE.noteMs);
    return () => clearTimeout(timer);
  }, [lastLanded]);

  const status = scene === 'seating' ? 'is taking his seat' : note ?? 'is listening';
  const shown = exhibits.filter((e) => e.landed);

  return (
    <m.div
      className={clsx(styles.watch, compact && styles.compact)}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: EASE_SMALL }}
    >
      <span className={styles.seat} aria-hidden="true">
        <Arch agentKey="judge" tone="lit" className={styles.arch} label="" />
      </span>
      <div className={styles.words}>
        <div className={styles.nameRow}>
          <p className={styles.name}>
            Titan <span className={styles.role}>the judge</span>
          </p>
          {compact && shown.length > 0 && (
            <ol className={styles.mini} aria-label="Evidence wall">
              {shown.map((e) => (
                <li key={e.letter} className={styles[`mini_${e.status}`]}>
                  <span aria-hidden="true">{e.letter}</span>
                  <span className="sr-only">
                    Exhibit {e.letter}: {e.text}. {STATUS_LABELS[e.status]}.
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <p className={styles.status}>
          <span className={styles.statusText}>
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={status}
                className={clsx(note && styles.note)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_SMALL }}
              >
                {status}
              </m.span>
            </AnimatePresence>
          </span>
          {/* Listening: the bars move while words are being read out. */}
          <span className={clsx(styles.meter, active && styles.meterOn)} aria-hidden="true">
            <i /><i /><i /><i />
          </span>
        </p>
      </div>
    </m.div>
  );
}
