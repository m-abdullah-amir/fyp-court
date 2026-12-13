import { Link } from 'react-router-dom';
import Logo from '../ui/Logo.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { DISCLAIMER, SITE } from '../../lib/site.js';
import styles from './Footer.module.css';

/** Small landing footer: who made it, the AI-opinion disclaimer and a few links. */
export default function Footer() {
  const { status } = useAuth();
  const authed = status === 'authed';
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brand}>
          <Logo />
          <p className={styles.tagline}>{SITE.tagline}</p>
          <p className={styles.meta}>
            {SITE.course}
            {SITE.university ? `, ${SITE.university}` : ''}, {SITE.year}
          </p>
        </div>
        <p className={styles.disclaimer}>{DISCLAIMER}</p>
        <nav className={styles.links} aria-label="Footer">
          <a href="#how">How it works</a>
          <a href="#verdict">The verdict</a>
          {authed ? (
            <Link to="/history">Your history</Link>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/signup">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
