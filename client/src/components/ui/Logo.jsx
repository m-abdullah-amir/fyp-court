import clsx from 'clsx';
import { Scale } from 'lucide-react';
import styles from './Logo.module.css';

/** Gradient square with a balance icon, plus the wordmark. */
export default function Logo({ compact = false, className }) {
  return (
    <span className={clsx(styles.logo, className)}>
      <span className={styles.mark} aria-hidden="true">
        <Scale size={18} strokeWidth={2.2} />
      </span>
      <span className={clsx(styles.word, compact && styles.compact)}>
        FYP <span className={styles.light}>Debate Panel</span>
      </span>
    </span>
  );
}
