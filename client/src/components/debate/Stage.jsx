import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gavel } from 'lucide-react';
import clsx from 'clsx';
import AgentAvatar from './AgentAvatar.jsx';
import { AGENTS } from '../../lib/agents.js';
import styles from './Stage.module.css';

// Seat positions (percent of the stage box). Titan chairs from the top, behind the bench.
const SEATS = {
  judge: { x: 50, y: 13, size: 64 },
  advocate: { x: 13, y: 52, size: 72 },
  skeptic: { x: 87, y: 52, size: 72 },
  engineer: { x: 50, y: 81, size: 72 },
};
const TABLE_CENTER_Y = 52;
const ORDER = ['judge', 'advocate', 'skeptic', 'engineer'];

function seatState(key, { status, activeKey, activePhase }) {
  if (status === 'connecting' || status === 'idle') return 'idle';
  if (status === 'deliberating') return key === 'judge' ? 'thinking' : 'dim';
  if (status === 'verdict' || status === 'done') return key === 'judge' ? 'active' : 'idle';
  if (status === 'error') return 'idle';
  if (key === activeKey) return activePhase === 'speaking' ? 'speaking' : 'thinking';
  return activeKey ? 'idle' : 'active';
}

/**
 * The round table (desktop). The active speaker's orb scales up with pulse rings and a light beam
 * runs from it toward the live transcript. During deliberation the debaters dim and Titan moves to
 * the centre of the table with orbiting sparks.
 */
export default function Stage({ title, status, activeKey, activePhase }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(520);
  const seated = status !== 'idle' && status !== 'connecting';
  const deliberating = status === 'deliberating';
  const beamKey = status === 'debating' && activeKey ? activeKey : null;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className={clsx(styles.stage, deliberating && styles.deliberating)} aria-hidden="true">
      <div className={styles.floorGlow} />

      <div className={styles.table}>
        <div className={styles.tableInner} />
        <AnimatePresence>
          {!deliberating && (
            <motion.p
              className={styles.title}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              {title}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <motion.div
        className={styles.bench}
        animate={{ opacity: deliberating ? 0.35 : 1 }}
        transition={{ duration: 0.5 }}
      >
        <Gavel size={14} />
      </motion.div>

      {/* Light beam from the speaker toward the transcript. */}
      <AnimatePresence>
        {beamKey && (
          <motion.span
            key={beamKey}
            className={styles.beam}
            style={{ left: `${SEATS[beamKey].x}%`, top: `${SEATS[beamKey].y}%`, '--agent': AGENTS[beamKey].color }}
            initial={{ opacity: 0, scaleX: 0 }}
            animate={{ opacity: activePhase === 'speaking' ? 1 : 0.45, scaleX: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
      </AnimatePresence>

      {ORDER.map((key, i) => {
        const seat = SEATS[key];
        const state = seatState(key, { status, activeKey, activePhase });
        const isJudgeCentre = key === 'judge' && deliberating;
        const moveY = isJudgeCentre ? ((TABLE_CENTER_Y - seat.y) / 100) * height : 0;
        return (
          <motion.div
            key={key}
            className={clsx(styles.seat, key === 'judge' && styles.judgeSeat)}
            style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{
              opacity: seated ? 1 : 0.25,
              scale: isJudgeCentre ? 1.3 : state === 'speaking' || state === 'thinking' ? 1.08 : 1,
              y: moveY,
            }}
            transition={{
              opacity: { duration: 0.5, delay: seated ? i * 0.12 : 0 },
              scale: { type: 'spring', stiffness: 260, damping: 22, delay: seated && status === 'debating' ? 0 : i * 0.12 },
              y: { type: 'spring', stiffness: 120, damping: 20 },
            }}
          >
            {isJudgeCentre && (
              <span className={styles.orbits}>
                <i style={{ '--orbit-r': '62px', animationDuration: '3.2s' }} />
                <i style={{ '--orbit-r': '74px', animationDuration: '4.6s', animationDelay: '-1.2s' }} />
                <i style={{ '--orbit-r': '54px', animationDuration: '2.6s', animationDelay: '-.6s' }} />
              </span>
            )}
            <AgentAvatar agentKey={key} size={seat.size} state={state} showLabel />
          </motion.div>
        );
      })}

      <AnimatePresence>
        {!seated && (
          <motion.p
            className={styles.caption}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            The panel is taking their seats...
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
