import { startTransition, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { History, LogOut, Plus, Zap } from 'lucide-react';
import clsx from 'clsx';
import Logo from '../ui/Logo.jsx';
import PageTransition from './PageTransition.jsx';
import FullPageLoader from './FullPageLoader.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useUsage } from '../../context/UsageContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { initials } from '../../lib/format.js';
import { spring } from '../../lib/motion.js';
import styles from './AppShell.module.css';

const NAV = [
  { to: '/new', label: 'New debate', icon: Plus, match: ['/new', '/debate'] },
  { to: '/history', label: 'History', icon: History, match: ['/history', '/debates/'] },
];

/** Keeps the old page on screen while it animates out (useOutlet would otherwise swap it instantly). */
function FrozenOutlet() {
  const outlet = useOutlet();
  const [frozen] = useState(outlet);
  return frozen;
}

/** Top bar for logged-in pages. Only the content below it transitions between routes. */
export default function AppShell() {
  const location = useLocation();
  const { pathname } = location;

  return (
    <div className={styles.shell}>
      <TopBar pathname={pathname} />
      <main id="main" tabIndex={-1} className={styles.main}>
        <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
          <PageTransition key={pathname}>
            <Suspense fallback={<FullPageLoader />}>
              <FrozenOutlet />
            </Suspense>
          </PageTransition>
        </AnimatePresence>
      </main>
    </div>
  );
}

function TopBar({ pathname }) {
  const [scrolled, setScrolled] = useState(false);
  const { left, usage } = useUsage();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={clsx(styles.header, scrolled && styles.scrolled, 'no-print')}>
      <div className={clsx('container', styles.bar)}>
        <Link to="/new" className={styles.brand} aria-label="FYP Debate Panel, new debate">
          <Logo compact />
        </Link>

        <nav aria-label="App" className={styles.nav}>
          <ul>
            {NAV.map(({ to, label, icon: Icon, match }) => {
              const active = match.some((m) => pathname === m || pathname.startsWith(m.endsWith('/') ? m : `${m}/`));
              return (
                <li key={to}>
                  <NavLink to={to} className={clsx(styles.link, active && styles.linkActive)} aria-current={active ? 'page' : undefined}>
                    <Icon size={16} aria-hidden="true" />
                    <span className={styles.linkLabel}>{label}</span>
                    {active && <motion.span layoutId="nav-underline" className={styles.underline} transition={spring} />}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.right}>
          {usage && (
            <span
              className={clsx(styles.usage, left === 0 && styles.usageOut)}
              title={`${usage.usedToday} of ${usage.limit} debates used today`}
            >
              <Zap size={14} aria-hidden="true" />
              <span className="mono">{left}</span>
              <span className={styles.usageText}>of {usage.limit} left today</span>
            </span>
          )}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    itemRef.current?.focus();
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); buttonRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function onLogout() {
    setOpen(false);
    // React Router runs navigations inside startTransition. Putting the logout in the same
    // transition makes React apply "signed out" and "now on /" together, so the route guard
    // never sees a signed-out user still on a protected page (which would bounce to /login).
    startTransition(() => {
      logout();
      navigate('/', { replace: true });
    });
    toast.info('Logged out', 'See you at the next debate.');
  }

  return (
    <div className={styles.menuWrap} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.avatar}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user?.name ?? 'you'}`}
        onClick={() => setOpen((o) => !o)}
      >
        {initials(user?.name)}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Account"
            className={styles.menu}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: spring }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.15 } }}
          >
            <div className={styles.menuHead}>
              <span className={styles.menuName}>{user?.name}</span>
              <span className={styles.menuEmail} title={user?.email}>{user?.email}</span>
            </div>
            <button ref={itemRef} type="button" role="menuitem" className={styles.menuItem} onClick={onLogout}>
              <LogOut size={16} aria-hidden="true" /> Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
