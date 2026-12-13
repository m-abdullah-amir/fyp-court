import { AnimatePresence, m } from 'framer-motion';
import { CircleCheck, CircleAlert, Info, X } from 'lucide-react';
import clsx from 'clsx';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import { small } from '../../lib/motion.js';
import styles from './Toast.module.css';

const ICONS = { success: CircleCheck, error: CircleAlert, info: Info };

/** Top-right stack on desktop, bottom on phones. Each toast says what happened and what to do next. */
export default function ToastViewport({ toasts, onDismiss }) {
  const isPhone = useMediaQuery('(max-width: 479px)');
  const offset = isPhone ? { y: 24, x: 0 } : { x: 32, y: 0 };

  return (
    <div className={styles.viewport} aria-live="polite" aria-relevant="additions">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = ICONS[t.type] ?? Info;
          return (
            <m.div
              key={t.id}
              layout
              role={t.type === 'error' ? 'alert' : 'status'}
              className={clsx(styles.toast, styles[t.type])}
              initial={{ opacity: 0, ...offset }}
              animate={{ opacity: 1, x: 0, y: 0, transition: small }}
              exit={{ opacity: 0, ...offset, transition: { duration: 0.18 } }}
            >
              <span className={styles.icon} aria-hidden="true"><Icon size={18} /></span>
              <div className={styles.text}>
                <p className={styles.title}>{t.title}</p>
                {t.message && <p className={styles.message}>{t.message}</p>}
              </div>
              <button type="button" className={styles.close} onClick={() => onDismiss(t.id)} aria-label="Dismiss notification">
                <X size={18} aria-hidden="true" />
              </button>
            </m.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
