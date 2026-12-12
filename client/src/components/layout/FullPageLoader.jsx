import { Scale } from 'lucide-react';
import styles from './FullPageLoader.module.css';

/** Short full-page loader (route guard, lazy page chunks). Fades in after a beat so fast loads never flash it. */
export default function FullPageLoader({ label = 'Loading' }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <div className={styles.mark} aria-hidden="true">
        <span className={styles.ring} />
        <Scale size={22} />
      </div>
      <span className={styles.label}>{label}…</span>
    </div>
  );
}
