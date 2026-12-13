import { m } from 'framer-motion';
import clsx from 'clsx';
import Arch from './Arch.jsx';
import { AGENTS, DEBATERS } from '../../lib/agents.js';
import { DUR, EASE_BIG, LIGHT, PACING } from '../../lib/motion.js';
import styles from './Bench.module.css';

/**
 * The bench: a dark stone ledge along the bottom of the debate room holding the three seats.
 * Each seat is a lit doorway with its own lamp. The speaker's seat is raised and its lamp burns
 * steady; a panelist who is still writing has a lamp that pulses. At dusk the lamps go out.
 * `rise` plays the entrance (seats rising 80 ms apart); the door has already played it when the
 * room is reached through it. A pool of lamplight on the ledge follows the floor from seat to seat.
 */
export default function Bench({ activeKey, thinkingKey, dusk = false, rise = true, riseDelay = 0.15, children }) {
  return (
    <div className={clsx(styles.bench, dusk && styles.dusk)}>
      <ol className={styles.seats} aria-label="The panel">
        {DEBATERS.map((key, i) => {
          const agent = AGENTS[key];
          const active = !dusk && key === activeKey;
          const thinking = !dusk && key === thinkingKey;
          const dimmed = !dusk && activeKey && !active;
          return (
            <m.li
              key={key}
              className={clsx(styles.seat, active && styles.active, thinking && styles.thinkingSeat, dimmed && styles.dimmed)}
              style={{ '--name': agent.nameColor }}
              initial={rise ? { y: '110%', opacity: 0 } : false}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, ease: EASE_BIG, delay: riseDelay + (i * PACING.seatStaggerMs) / 1000 }}
              aria-current={active ? 'true' : undefined}
              data-seat={key}
            >
              {active && (
                <m.span
                  layoutId="bench-light"
                  className={styles.pool}
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ layout: { duration: LIGHT.benchLight, ease: EASE_BIG }, opacity: { duration: DUR.small } }}
                />
              )}
              <span className={styles.lift}>
                <span className={styles.door}>
                  <span className={styles.lamp} aria-hidden="true" />
                  <Arch agentKey={key} tone={dusk ? 'dusk' : 'room'} label="" className={styles.arch} />
                </span>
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
            </m.li>
          );
        })}
      </ol>
      {children && <div className={styles.end}>{children}</div>}
    </div>
  );
}
