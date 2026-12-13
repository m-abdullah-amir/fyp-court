import Arch from '../courtyard/Arch.jsx';
import Button from '../ui/Button.jsx';
import styles from './NoDebate.module.css';

/** Reached by refreshing or opening /debate directly: an empty doorway and the way out. */
export default function NoDebate() {
  return (
    <main id="main" tabIndex={-1} className={styles.empty}>
      <Arch tone="empty" width={120} label="" />
      <div className={styles.emptyText}>
        <h1>No debate is running</h1>
        <p>Refreshing the page stops a live debate. If one had started, it is in your history as interrupted.</p>
        <div className={styles.emptyActions}>
          <Button to="/new">Start a new debate</Button>
          <Button to="/history" variant="secondary">View history</Button>
        </div>
      </div>
    </main>
  );
}
