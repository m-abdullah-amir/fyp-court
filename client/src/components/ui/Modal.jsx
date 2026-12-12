import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import clsx from 'clsx';
import { spring } from '../../lib/motion.js';
import styles from './Modal.module.css';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Centered glass dialog. Traps focus, closes on Escape and backdrop click,
 * locks page scroll and returns focus to the element that opened it.
 */
export default function Modal({ open, onClose, ...props }) {
  return createPortal(
    <AnimatePresence>{open && <ModalPanel onClose={onClose} {...props} />}</AnimatePresence>,
    document.body,
  );
}

function ModalPanel({ onClose, title, description, size = 'md', initialFocusRef, children, footer, icon: Icon, tone = 'primary' }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    const target = initialFocusRef?.current ?? panelRef.current;
    target?.focus({ preventScroll: true });

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) { e.preventDefault(); return; }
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
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [initialFocusRef]);

  return (
    <div className={styles.root}>
      <motion.div
        className={styles.backdrop}
        onClick={() => onCloseRef.current?.()}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={clsx(styles.panel, styles[size])}
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0, transition: spring }}
        exit={{ opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.18 } }}
      >
        <header className={styles.header}>
          {Icon && (
            <span className={clsx(styles.icon, styles[`icon_${tone}`])} aria-hidden="true">
              <Icon size={20} />
            </span>
          )}
          <div className={styles.headText}>
            <h2 id={titleId} className={styles.title}>{title}</h2>
            {description && <p id={descId} className={styles.description}>{description}</p>}
          </div>
          <button type="button" className={styles.close} onClick={() => onCloseRef.current?.()} aria-label="Close dialog">
            <X size={18} />
          </button>
        </header>
        <div className={styles.body}>{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </motion.div>
    </div>
  );
}
