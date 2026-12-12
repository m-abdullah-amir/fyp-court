import { motion } from 'framer-motion';
import clsx from 'clsx';
import AgentAvatar from './AgentAvatar.jsx';
import { AGENTS, PANEL } from '../../lib/agents.js';
import styles from './OrbStrip.module.css';

function orbState(key, { status, activeKey, activePhase }) {
  if (status === 'deliberating') return key === 'judge' ? 'thinking' : 'dim';
  if (status === 'verdict' || status === 'done') return key === 'judge' ? 'active' : 'idle';
  if (status !== 'debating') return 'idle';
  if (key === activeKey) return activePhase === 'speaking' ? 'speaking' : 'thinking';
  return 'idle';
}

/** Phones and tablets: the round table collapses into a strip of four small orbs under the header. */
export default function OrbStrip({ status, activeKey, activePhase }) {
  const seated = status !== 'idle' && status !== 'connecting';
  return (
    <div className={styles.strip} aria-hidden="true">
      {PANEL.map((key, i) => {
        const state = orbState(key, { status, activeKey, activePhase });
        const highlighted = state === 'speaking' || state === 'thinking';
        return (
          <motion.div
            key={key}
            className={clsx(styles.slot, highlighted && styles.highlighted)}
            style={{ '--agent': AGENTS[key].color }}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: seated ? 1 : 0.35, y: 0, scale: highlighted ? 1.15 : 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24, delay: seated ? i * 0.08 : 0 }}
          >
            <AgentAvatar agentKey={key} size={38} state={state} />
            <span className={styles.name}>{AGENTS[key].name}</span>
          </motion.div>
        );
      })}
    </div>
  );
}
