import { motion } from 'framer-motion';
import clsx from 'clsx';
import { fadeUp, stagger } from '../../lib/motion.js';
import styles from './EmptyState.module.css';

/** Illustration (SVG + gradients), headline, one line of help and a primary action. */
export default function EmptyState({ title, text, action, variant = 'table', className }) {
  return (
    <motion.div
      className={clsx(styles.wrap, className)}
      variants={stagger(0.08)}
      initial="hidden"
      animate="show"
    >
      <motion.div variants={fadeUp} className={styles.art} aria-hidden="true">
        {variant === 'search' ? <SearchArt /> : <TableArt />}
      </motion.div>
      <motion.h2 variants={fadeUp} className={styles.title}>{title}</motion.h2>
      {text && <motion.p variants={fadeUp} className={styles.text}>{text}</motion.p>}
      {action && <motion.div variants={fadeUp} className={styles.action}>{action}</motion.div>}
    </motion.div>
  );
}

function TableArt() {
  return (
    <svg viewBox="0 0 220 150" width="220" height="150">
      <defs>
        <radialGradient id="es-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#7C5CFF" stopOpacity=".45" />
          <stop offset="1" stopColor="#7C5CFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="es-table" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1B2350" />
          <stop offset="1" stopColor="#0F1533" />
        </linearGradient>
        <linearGradient id="es-rim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7C5CFF" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <ellipse cx="110" cy="84" rx="100" ry="56" fill="url(#es-glow)" />
      <ellipse cx="110" cy="86" rx="70" ry="30" fill="url(#es-table)" stroke="url(#es-rim)" strokeOpacity=".7" />
      <ellipse cx="110" cy="86" rx="46" ry="16" fill="none" stroke="#fff" strokeOpacity=".06" />
      <circle cx="34" cy="84" r="12" fill="#34D399" fillOpacity=".85" />
      <circle cx="186" cy="84" r="12" fill="#FB7185" fillOpacity=".85" />
      <circle cx="110" cy="132" r="12" fill="#FBBF24" fillOpacity=".85" />
      <circle cx="110" cy="38" r="14" fill="#A78BFA" fillOpacity=".9" />
      <circle cx="34" cy="84" r="18" fill="none" stroke="#34D399" strokeOpacity=".25" />
      <circle cx="186" cy="84" r="18" fill="none" stroke="#FB7185" strokeOpacity=".25" />
      <circle cx="110" cy="132" r="18" fill="none" stroke="#FBBF24" strokeOpacity=".25" />
      <circle cx="110" cy="38" r="21" fill="none" stroke="#A78BFA" strokeOpacity=".3" />
      <rect x="86" y="80" width="48" height="5" rx="2.5" fill="#fff" fillOpacity=".18" />
      <rect x="94" y="90" width="32" height="4" rx="2" fill="#fff" fillOpacity=".1" />
    </svg>
  );
}

function SearchArt() {
  return (
    <svg viewBox="0 0 220 150" width="220" height="150">
      <defs>
        <radialGradient id="es-sglow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#22D3EE" stopOpacity=".35" />
          <stop offset="1" stopColor="#22D3EE" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="es-lens" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7C5CFF" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <ellipse cx="110" cy="76" rx="96" ry="60" fill="url(#es-sglow)" />
      <rect x="40" y="40" width="96" height="16" rx="8" fill="#fff" fillOpacity=".08" />
      <rect x="40" y="66" width="120" height="16" rx="8" fill="#fff" fillOpacity=".06" />
      <rect x="40" y="92" width="76" height="16" rx="8" fill="#fff" fillOpacity=".05" />
      <circle cx="146" cy="78" r="26" fill="#0F1533" fillOpacity=".7" stroke="url(#es-lens)" strokeWidth="5" />
      <path d="M165 98l20 20" stroke="url(#es-lens)" strokeWidth="8" strokeLinecap="round" />
      <path d="M136 72q10-10 20 0" stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}
