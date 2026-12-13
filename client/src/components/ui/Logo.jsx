import clsx from 'clsx';
import styles from './Logo.module.css';

/** A small lit doorway, plus the wordmark. */
export default function Logo({ compact = false, className }) {
  return (
    <span className={clsx(styles.logo, className)}>
      <span className={styles.mark} aria-hidden="true" />
      <span className={clsx(styles.word, compact && styles.compact)}>
        FYP <span className={styles.light}>Debate Panel</span>
      </span>
    </span>
  );
}
