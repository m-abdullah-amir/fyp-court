import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import AgentAvatar from './AgentAvatar.jsx';
import ProviderBadge from '../ui/ProviderBadge.jsx';
import { spring } from '../../lib/motion.js';
import styles from './DeliberationScreen.module.css';

const LINES = [
  'Titan is weighing the arguments...',
  'Scoring originality...',
  'Checking feasibility...',
  'Comparing Valeria and Fox...',
  'Writing improvements...',
];

/** Titan "weighs the arguments": rotating status lines and a shimmering progress bar. */
export default function DeliberationScreen({ judge }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % LINES.length), 1300);
    return () => clearInterval(timer);
  }, []);

  return (
    <motion.section
      className={styles.card}
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8 }}
      transition={spring}
      aria-label="Titan is deliberating"
    >
      <div className={styles.orbWrap}>
        <span className={styles.orbits} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <AgentAvatar agentKey="judge" size={64} state="thinking" />
      </div>
      <div className={styles.copy}>
        <p className="eyebrow">Deliberation</p>
        <div className={styles.lineBox} role="status">
          <AnimatePresence mode="wait">
            <motion.p
              key={index}
              className={styles.line}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {LINES[index]}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className={styles.bar} aria-hidden="true">
          <span />
        </div>
        {judge?.provider && (
          <div className={styles.meta}>
            <ProviderBadge provider={judge.provider} model={judge.model} />
          </div>
        )}
      </div>
    </motion.section>
  );
}
