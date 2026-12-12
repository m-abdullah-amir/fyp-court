import styles from './AuroraBackground.module.css';

/**
 * Fixed, non-interactive background: three soft gradient blobs drifting slowly
 * (CSS transform keyframes, 30-45 s loops), a faint grid with a radial fade, and film grain.
 */
export default function AuroraBackground() {
  return (
    <div className={styles.root} data-aurora="" aria-hidden="true">
      <div className={`${styles.blob} ${styles.violet}`} />
      <div className={`${styles.blob} ${styles.cyan}`} />
      <div className={`${styles.blob} ${styles.magenta}`} />
      <div className={styles.grid} />
      <div className={styles.noise} />
    </div>
  );
}
