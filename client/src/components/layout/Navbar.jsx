import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';
import clsx from 'clsx';
import Logo from '../ui/Logo.jsx';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import styles from './Navbar.module.css';

const LINKS = [
  { href: '#how', label: 'How it works' },
  { href: '#verdict', label: 'The verdict' },
];

/**
 * Public sticky top bar. Transparent at the top, solid after 8px of scroll; menu drawer on mobile.
 * `overlay` lets the page run up behind it (the landing sky).
 */
export default function Navbar({ showLinks = true, overlay = false }) {
  const { status } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const authed = status === 'authed';

  return (
    <header className={clsx(styles.header, overlay && styles.overlay, scrolled && styles.scrolled)}>
      <nav className={clsx('container', styles.nav)} aria-label="Main">
        <Link to="/" className={styles.brand} aria-label="FYP Debate Panel home">
          <Logo />
        </Link>

        {showLinks && (
          <ul className={styles.links}>
            {LINKS.map((l) => (
              <li key={l.href}><a href={l.href} className={styles.link}>{l.label}</a></li>
            ))}
          </ul>
        )}

        <div className={styles.actions}>
          {authed ? (
            <Button to="/new" size="sm" iconRight={ArrowRight}>Open the app</Button>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm" className={styles.hideXs}>Log in</Button>
              <Button to="/signup" size="sm" className={styles.hideXs}>Start a debate</Button>
            </>
          )}
          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </nav>

      <MobileDrawer
        open={open}
        authed={authed}
        showLinks={showLinks}
        onClose={() => {
          setOpen(false);
          menuButtonRef.current?.focus();
        }}
      />
    </header>
  );
}

function MobileDrawer({ open, onClose, authed, showLinks }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector('a, button')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className={styles.drawerRoot}>
          <motion.div
            className={styles.drawerBackdrop}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className={styles.drawer}
            initial={{ x: '100%' }}
            animate={{ x: 0, transition: { type: 'spring', stiffness: 380, damping: 36 } }}
            exit={{ x: '100%', transition: { duration: 0.22 } }}
          >
            <div className={styles.drawerHead}>
              <Logo />
              <button type="button" className={styles.menuButton} onClick={onClose} aria-label="Close menu">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {showLinks && (
              <ul className={styles.drawerLinks}>
                {LINKS.map((l, i) => (
                  <motion.li
                    key={l.href}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0, transition: { delay: 0.08 + i * 0.06 } }}
                  >
                    <a href={l.href} onClick={onClose}>{l.label}</a>
                  </motion.li>
                ))}
              </ul>
            )}
            <div className={styles.drawerActions}>
              {authed ? (
                <Button to="/new" block size="lg" onClick={onClose} iconRight={ArrowRight}>Open the app</Button>
              ) : (
                <>
                  <Button to="/signup" block size="lg" onClick={onClose}>Start a debate</Button>
                  <Button to="/login" variant="secondary" block size="lg" onClick={onClose}>Log in</Button>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
