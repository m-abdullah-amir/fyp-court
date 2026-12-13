import Button from '../ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import styles from './ClosingCta.module.css';

/** The last word: Titan's doorway, lit and waiting. */
export default function ClosingCta() {
  const { status } = useAuth();
  return (
    <section className={styles.section} aria-labelledby="cta-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.copy}>
          <h2 id="cta-title" className={styles.title}>Your idea deserves a tougher audience than your group chat.</h2>
          <p className={styles.text}>Get the hard questions now, while there is still time to fix the answers.</p>
          <Button to={status === 'authed' ? '/new' : '/signup'} size="lg" className={styles.cta}>
            Put it to the panel
          </Button>
        </div>
        <div className={styles.door} aria-hidden="true">
          <span className={styles.glow} />
          <span className={styles.arch}>
            <span className={styles.initial}>T</span>
          </span>
          <span className={styles.spill} />
          <span className={styles.plate}>Titan is waiting</span>
        </div>
      </div>
    </section>
  );
}
