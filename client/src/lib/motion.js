// The motion language (Section 11.6) as reusable Framer Motion presets.

export const EASE_OUT = [0.22, 1, 0.36, 1];

/** Spring pop: speech bubbles, modals, toasts, labels. */
export const spring = { type: 'spring', stiffness: 380, damping: 26 };

/** Page transition: fade + 12px slide up on enter (350 ms), quicker fade + 8px on exit (200 ms). */
export const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE_OUT } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2, ease: EASE_OUT } },
};

/** Stagger in: children fade and slide up 16px, 70-100 ms apart. */
export const stagger = (gap = 0.08, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT } },
};

export const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.4, ease: EASE_OUT } },
};

export const popIn = {
  hidden: { opacity: 0, scale: 0.92 },
  show: { opacity: 1, scale: 1, transition: spring },
};
