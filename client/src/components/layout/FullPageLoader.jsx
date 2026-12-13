import styles from './FullPageLoader.module.css';

/** Short full-page loader (route guard, lazy page chunks): a doorway whose lamp breathes. Fades in after a beat so fast loads never flash it. */
export default function FullPageLoader({ label = 'Loading' }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <span className={styles.door} aria-hidden="true">
        <span className={`${styles.glow} keep-motion`} />
      </span>
      <span className={styles.label}>{label}...</span>
    </div>
  );
}
