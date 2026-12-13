import { ArrowLeft } from 'lucide-react';
import Navbar from '../components/layout/Navbar.jsx';
import Button from '../components/ui/Button.jsx';
import Fireflies from '../components/courtyard/Fireflies.jsx';
import Motes from '../components/courtyard/Motes.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './NotFound.module.css';

/** 404: an empty doorway. Fox's lamp is still warm on the floor; Fox himself has gone looking. */
export default function NotFound() {
  useDocumentTitle('Page not found');
  const { status } = useAuth();
  const authed = status === 'authed';
  return (
    <>
      <Navbar showLinks={false} />
      <main id="main" tabIndex={-1} className={styles.main}>
        <div className={styles.scene} aria-hidden="true">
          <span className={styles.glow} />
          <span className={styles.door}>
            <span className={styles.inside} />
            <Motes count={8} rise={110} className={styles.doorMotes} />
          </span>
          <span className={styles.spill} />
          <span className={styles.floor} />
          {/* Fox's lantern, left at the door while he looks for the page. */}
          <span className={styles.lantern}>
            <span className={styles.lanternGlow} />
            <span className={styles.lanternBody} />
          </span>
          <Fireflies count={5} seed={13} className={styles.fireflies} />
        </div>
        <div className={styles.copy}>
          <p className={styles.code}>Page not found</p>
          <h1 className={styles.title}>Even Fox couldn&apos;t find this page.</h1>
          <p className={styles.text}>
            He checked twice and asked who else already built it. The link may be old, or the page may have moved.
          </p>
          <div className={styles.actions}>
            <Button to={authed ? '/new' : '/'} size="lg" iconLeft={ArrowLeft}>
              {authed ? 'Start a new debate' : 'Back to the courtyard'}
            </Button>
            {authed && <Button to="/history" variant="secondary" size="lg">Your history</Button>}
          </div>
        </div>
      </main>
    </>
  );
}
