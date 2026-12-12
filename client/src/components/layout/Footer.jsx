import { Link } from 'react-router-dom';
import Logo from '../ui/Logo.jsx';
import { DISCLAIMER, SITE } from '../../lib/site.js';
import styles from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brand}>
          <Logo />
          <p className={styles.meta}>
            {SITE.course}
            {SITE.university ? ` · ${SITE.university}` : ''} · {SITE.year}
          </p>
        </div>
        <p className={styles.disclaimer}>{DISCLAIMER}</p>
        <nav className={styles.links} aria-label="Footer">
          <a href="#how">How it works</a>
          <a href="#panel">The panel</a>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Sign up</Link>
        </nav>
      </div>
    </footer>
  );
}
