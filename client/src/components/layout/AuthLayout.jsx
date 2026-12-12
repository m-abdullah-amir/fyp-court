import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Logo from '../ui/Logo.jsx';
import AgentAvatar from '../debate/AgentAvatar.jsx';
import { AGENTS } from '../../lib/agents.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { EASE_OUT } from '../../lib/motion.js';
import styles from './AuthLayout.module.css';

const QUOTES = [
  { agent: 'skeptic', text: 'Who else already built this?' },
  { agent: 'advocate', text: 'A real problem with real users is half the battle won.' },
  { agent: 'engineer', text: 'Cut the scope in half. Then ship the half that matters.' },
  { agent: 'judge', text: 'I score the idea, not the length of the description.' },
  { agent: 'skeptic', text: 'How will you prove it actually works?' },
  { agent: 'engineer', text: 'Pick a dataset you can actually get this semester.' },
];

/** Split layout: rotating agent quotes on the left (desktop), glass form card on the right. */
export default function AuthLayout({ children }) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduced) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % QUOTES.length), 4200);
    return () => clearInterval(t);
  }, [reduced]);

  const quote = QUOTES[i];
  const agent = AGENTS[quote.agent];

  return (
    <div className={styles.layout}>
      <header className={styles.top}>
        <Link to="/" aria-label="FYP Debate Panel home" className={styles.home}><Logo /></Link>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <section className={styles.side} aria-hidden="true">
          <div className={styles.sideInner}>
            <span className="eyebrow">Overheard at the panel</span>
            <div className={styles.quoteBox}>
              <AnimatePresence mode="wait">
                <motion.figure
                  key={i}
                  className={styles.quote}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT } }}
                  exit={{ opacity: 0, y: -10, transition: { duration: 0.25 } }}
                >
                  <AgentAvatar agentKey={quote.agent} size={64} state="speaking" />
                  <blockquote className={styles.text}>&ldquo;{quote.text}&rdquo;</blockquote>
                  <figcaption className={styles.by} style={{ color: agent.color }}>
                    {agent.name}, {agent.title}
                  </figcaption>
                </motion.figure>
              </AnimatePresence>
            </div>
            <div className={styles.dots}>
              {QUOTES.map((q, n) => (
                <span key={n} className={n === i ? styles.dotOn : styles.dot} />
              ))}
            </div>
          </div>
        </section>
        <section className={styles.formSide}>{children}</section>
      </main>
    </div>
  );
}
