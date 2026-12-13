import { motion } from 'framer-motion';
import clsx from 'clsx';
import Arch from './Arch.jsx';
import { AGENTS, DEBATERS } from '../../lib/agents.js';
import { EASE_BIG, PACING } from '../../lib/motion.js';
import styles from './Bench.module.css';

/**
 * The bench: a limewash ledge along the bottom of the debate room holding the three seats.
 * It never floods with a room colour. The active seat is raised and the others dimmed; a seat
 * whose panelist is still writing shows a quiet thinking mark. At dusk the seats become dark
 * shapes with lit doorways.
 */
export default function Bench({ activeKey, thinkingKey, dusk = false, children }) {
  return (
    <div className={clsx(styles.bench, dusk && styles.dusk)}>
      <span className={styles.nightVeil} aria-hidden="true" />
      <ol className={styles.seats} aria-label="The panel">
        {DEBATERS.map((key, i) => {
          const agent = AGENTS[key];
          const active = !dusk && key === activeKey;
          const thinking = !dusk && key === thinkingKey;
          const dimmed = !dusk && activeKey && !active;
          return (
            <motion.li
              key={key}
              className={clsx(styles.seat, active && styles.active, dimmed && styles.dimmed)}
              initial={{ y: '110%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, ease: EASE_BIG, delay: 0.15 + (i * PACING.seatStaggerMs) / 1000 }}
              aria-current={active ? 'true' : undefined}
              data-seat={key}
            >
              <span className={styles.lift}>
                <Arch agentKey={key} tone={dusk ? 'dusk' : 'room'} label="" className={styles.arch} />
                <span className={styles.label}>
                  <span className={styles.name}>{agent.name}</span>
                  <span className={styles.role}>
                    {thinking ? (
                      <span className={styles.thinking}>
                        writing<span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
                      </span>
                    ) : (
                      agent.title
                    )}
                  </span>
                </span>
              </span>
            </motion.li>
          );
        })}
      </ol>
      {children && <div className={styles.end}>{children}</div>}
    </div>
  );
}
