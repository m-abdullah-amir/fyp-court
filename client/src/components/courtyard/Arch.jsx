import clsx from 'clsx';
import { AGENTS } from '../../lib/agents.js';
import styles from './Arch.module.css';

/**
 * The arch (border-radius: 999px 999px 0 0): doorways, seats and avatars.
 * An agent's arch is filled with their room colour and carries a large initial.
 *
 * tone: "room" (filled, default) | "dusk" (dark shape with a lit skintone doorway) | "lit" (skintone)
 *       | "closed" (an empty wooden door) | "empty" (an open doorway with nothing inside)
 * `width` is in px (or set --w in CSS); the height follows the arch's 3:4 proportion.
 */
export default function Arch({
  agentKey,
  width,
  tone = 'room',
  label,
  showInitial = true,
  className,
  style,
  children,
  ...rest
}) {
  const agent = agentKey ? AGENTS[agentKey] : null;
  const accessibleName = label ?? (agent ? `${agent.name}, ${agent.title.toLowerCase()}` : undefined);

  return (
    <span
      className={clsx(styles.arch, styles[tone], className)}
      style={{ ...(width ? { '--w': `${width}px` } : null), '--fill': agent?.color ?? 'var(--dark-wood)', ...style }}
      role={accessibleName ? 'img' : undefined}
      aria-label={accessibleName}
      aria-hidden={accessibleName ? undefined : 'true'}
      data-arch=""
      {...rest}
    >
      {tone === 'dusk' && <span className={styles.doorway} aria-hidden="true" />}
      {showInitial && agent && (
        <span className={styles.initial} aria-hidden="true">{agent.initial}</span>
      )}
      {children}
    </span>
  );
}
