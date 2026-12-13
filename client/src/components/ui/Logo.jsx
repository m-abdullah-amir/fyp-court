import clsx from 'clsx';
import styles from './Logo.module.css';

/** The logo: a small lit arch, then the wordmark, "FYP" in bold and "Court" in lamp amber. */
export default function Logo({ compact = false, className }) {
  return (
    <span className={clsx(styles.logo, compact && styles.compact, className)}>
      <span className={styles.mark} aria-hidden="true" />
      <span className={styles.word}>
        <span className={styles.fyp}>FYP</span> <span className={styles.court}>Court</span>
      </span>
    </span>
  );
}
