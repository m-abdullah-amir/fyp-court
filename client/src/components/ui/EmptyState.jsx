import clsx from 'clsx';
import Arch from '../courtyard/Arch.jsx';
import styles from './EmptyState.module.css';

/**
 * A doorway on the wall, a headline, one line of help and an action.
 * door: "closed" (nothing here yet) | "empty" (an open doorway with nobody in it).
 */
export default function EmptyState({ title, text, action, door = 'closed', headingLevel = 2, className }) {
  const Heading = `h${headingLevel}`;
  return (
    <div className={clsx(styles.wrap, className)}>
      <div className={styles.scene} aria-hidden="true">
        <span className={styles.glow} />
        <Arch tone={door} className={styles.door} />
        <span className={styles.floor} />
      </div>
      <Heading className={styles.title}>{title}</Heading>
      {text && <p className={styles.text}>{text}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
