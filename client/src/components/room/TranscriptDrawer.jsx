import { Fragment, useEffect, useRef, useState } from 'react';
import Drawer from '../ui/Drawer.jsx';
import Arch from '../courtyard/Arch.jsx';
import { AGENTS, ROUND_LABELS, providerLabel } from '../../lib/agents.js';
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

  const rounds = [...new Set(entries.map((e) => e.round))];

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
        {entries.length === 0 && <p className={styles.empty}>Finished speeches appear here.</p>}
        {rounds.map((round) => (
          <Fragment key={round}>
            <h3 className={styles.round}>Round {round}: {ROUND_LABELS[round]}</h3>
            {entries
              .filter((e) => e.round === round)
              .map((e) => {
                const agent = AGENTS[e.agentKey];
                return (
                  <article key={e.seq} className={styles.entry}>
                    <Arch agentKey={e.agentKey} label="" className={styles.avatar} />
                    <div className={styles.body}>
                      <p className={styles.who}>
                        <span className={styles.name}>{agent.name}</span> {agent.title.toLowerCase()}
                      </p>
                      <p className={styles.text}>{e.text}{e.cut && ' (Cut off before finishing.)'}</p>
                      {e.provider && (
                        <p className={styles.provider}>
                          {e.provider === 'mock' ? 'Mock (practice mode)' : providerLabel(e.provider)}
                          {e.fallback && `, after ${providerLabel(e.fallback.from)} was busy`}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
          </Fragment>
        ))}
      </div>
    </Drawer>
  );
}
