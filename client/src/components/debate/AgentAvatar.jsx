import clsx from 'clsx';
import Arch from '../courtyard/Arch.jsx';
import { AGENTS } from '../../lib/agents.js';
import styles from './AgentAvatar.module.css';

/**
 * An agent as an arch with a large initial, optionally followed by name and role.
 * `size` is the arch's height in px. state: idle | active | speaking | thinking | dim.
 */
export default function AgentAvatar({ agentKey, size = 64, state = 'idle', showLabel = false, compactLabel = false, className, style }) {
  const agent = AGENTS[agentKey];
  if (!agent) return null;

  return (
    <span className={clsx(styles.avatar, state === 'dim' && styles.dim, className)} style={style} data-state={state}>
      <Arch agentKey={agentKey} width={Math.round(size * 0.75)} label={showLabel ? '' : undefined} />
      {showLabel && (
        <span className={styles.label}>
          <span className={styles.name}>{agent.name}</span>
          {!compactLabel && <span className={styles.title}>{agent.title}</span>}
        </span>
      )}
    </span>
  );
}
