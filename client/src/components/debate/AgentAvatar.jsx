import clsx from 'clsx';
import { AGENTS } from '../../lib/agents.js';
import styles from './AgentAvatar.module.css';

/**
 * Circular glass orb with the agent's colour and icon.
 * state: idle (dim) | thinking (dashed ring rotates) | speaking (pulse rings, glow, scale 1.06)
 *        | active (bright, no pulse) | dim (receded, e.g. during deliberation)
 */
export default function AgentAvatar({ agentKey, size = 64, state = 'idle', showLabel = false, compactLabel = false, className, style }) {
  const agent = AGENTS[agentKey];
  if (!agent) return null;
  const Icon = agent.icon;

  return (
    <div
      className={clsx(styles.avatar, styles[state], className)}
      style={{ '--agent': agent.color, '--size': `${size}px`, ...style }}
      data-state={state}
    >
      <div className={styles.orbWrap}>
        <span className={styles.pulse} aria-hidden="true" />
        <span className={clsx(styles.pulse, styles.pulseLate)} aria-hidden="true" />
        <span className={styles.thinkRing} aria-hidden="true" />
        <span className={styles.orb} role="img" aria-label={`${agent.name}, ${agent.title}`}>
          <Icon size={Math.round(size * 0.4)} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      {showLabel && (
        <div className={clsx(styles.label, compactLabel && styles.labelCompact)}>
          <span className={styles.name}>{agent.name}</span>
          {!compactLabel && <span className={styles.title}>{agent.title}</span>}
        </div>
      )}
    </div>
  );
}
