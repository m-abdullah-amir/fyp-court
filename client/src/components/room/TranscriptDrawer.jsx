import { useEffect, useRef, useState } from 'react';
import Drawer from '../ui/Drawer.jsx';
import TranscriptList from '../verdict/TranscriptList.jsx';
import styles from './TranscriptDrawer.module.css';

/**
 * Finished speeches, in order (role="log"). It follows the newest speech unless the reader pauses
 * auto-scroll. Announcements for screen readers come from the room's own live log, so this one
 * stays quiet (aria-live="off") and nothing is read twice.
 */
export default function TranscriptDrawer({ open, onClose, entries, meta }) {
  const [paused, setPaused] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (!open || paused) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [open, paused, entries.length]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Transcript"
      meta={meta}
      actions={
        <button type="button" className={styles.pause} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
          {paused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
        </button>
      }
    >
      <div ref={scrollRef} className={styles.log} role="log" aria-live="off" aria-label="Debate transcript" tabIndex={0}>
        <TranscriptList entries={entries} />
      </div>
    </Drawer>
  );
}
