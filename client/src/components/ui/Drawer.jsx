import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { DUR, EASE_BIG } from '../../lib/motion.js';
import styles from './Drawer.module.css';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A paper panel that slides in from the right. Traps focus, closes on Escape and on the veil,
 * and returns focus to the button that opened it.
 */
export default function Drawer({ open, onClose, ...props }) {
  return createPortal(
    <AnimatePresence>{open && <DrawerPanel onClose={onClose} {...props} />}</AnimatePresence>,
    document.body,
  );
}

function DrawerPanel({ onClose, title, meta, actions, children }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div className={styles.root}>
      <motion.div
        className={styles.veil}
        onClick={() => onCloseRef.current?.()}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: DUR.small }}
      />
      <motion.aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles.panel}
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.5, ease: EASE_BIG }}
      >
        <header className={styles.header}>
          <div className={styles.headText}>
            <h2 id={titleId} className={styles.title}>{title}</h2>
            {meta && <p className={styles.meta}>{meta}</p>}
          </div>
          {actions}
          <button type="button" className={styles.close} onClick={() => onCloseRef.current?.()} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className={styles.body}>{children}</div>
      </motion.aside>
    </div>
  );
}
