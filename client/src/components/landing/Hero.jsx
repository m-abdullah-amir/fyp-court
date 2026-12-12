import { useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Cpu, Gift, Radio, Sparkles, Trophy } from 'lucide-react';
import Button from '../ui/Button.jsx';
import MiniDemo from './MiniDemo.jsx';
import AgentAvatar from '../debate/AgentAvatar.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import { EASE_OUT } from '../../lib/motion.js';
import styles from './Hero.module.css';

const PLAIN = ['Let', 'three', 'AIs', 'argue', 'about', 'your', 'FYP'];
const GRADIENT = ['before', 'your', 'supervisor', 'does.'];

const CHIPS = [
  { icon: Cpu, label: '3 different AI models' },
  { icon: Radio, label: 'Live debate' },
  { icon: Trophy, label: 'Score out of 100' },
  { icon: Gift, label: '100% free' },
];

// Floating orbs around the demo panel; `depth` controls the parallax strength.
const ORBS = [
  { key: 'advocate', size: 54, className: 'orbA', depth: 18 },
  { key: 'skeptic', size: 46, className: 'orbB', depth: -14 },
  { key: 'engineer', size: 42, className: 'orbC', depth: 10 },
  { key: 'judge', size: 50, className: 'orbD', depth: -20 },
];

export default function Hero() {
  const { status } = useAuth();
  const reduced = useReducedMotion();
  const finePointer = useMediaQuery('(hover: hover) and (pointer: fine)');
  const visualRef = useRef(null);
  const frame = useRef(0);
  const authed = status === 'authed';

  // Gentle parallax: rAF-throttled, mouse only, off under reduced motion.
  function onPointerMove(e) {
    if (reduced || !finePointer) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = visualRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px', ((clientX - r.left) / r.width - 0.5).toFixed(3));
      el.style.setProperty('--py', ((clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  }

  let wordIndex = 0;
  const word = (w, gradient, i, n) => {
    const delay = 0.12 + wordIndex++ * 0.06;
    // Real spaces between the inline-block words keep copy-paste and text selection natural.
    return [
      <motion.span
        key={`${w}-${delay}`}
        className={gradient ? styles.gradWord : styles.word}
        style={gradient ? { backgroundPosition: `${(i / (n - 1)) * 100}% 0` } : undefined}
        initial={{ opacity: 0, y: '0.45em' }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay, ease: EASE_OUT }}
      >
        {w}
      </motion.span>,
      ' ',
    ];
  };

  return (
    <section className={styles.hero} onPointerMove={onPointerMove}>
      <div className={`container ${styles.grid}`}>
        <div className={styles.copy}>
          <motion.span
            className={styles.eyebrow}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <Sparkles size={14} aria-hidden="true" />
            Free AI panel for final year projects
          </motion.span>

          <h1 className={styles.headline} aria-label="Let three AIs argue about your FYP before your supervisor does.">
            <span aria-hidden="true">
              {PLAIN.flatMap((w, i) => word(w, false, i, PLAIN.length))}
              {GRADIENT.flatMap((w, i) => word(w, true, i, GRADIENT.length))}
            </span>
          </h1>

          <motion.p
            className={styles.sub}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.8, ease: EASE_OUT }}
          >
            Three AI panelists debate your idea live, then a judge scores it out of 100 and shows you how to make it stronger.
          </motion.p>

          <motion.div
            className={styles.ctas}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.92, ease: EASE_OUT }}
          >
            <div className={styles.primaryCta}>
              <span className="gradient-ring" aria-hidden="true" />
              <Button to={authed ? '/new' : '/signup'} size="lg" iconRight={ArrowRight}>
                Start a debate
              </Button>
            </div>
            <Button to={authed ? '/history' : '/login'} variant="secondary" size="lg">
              {authed ? 'View history' : 'Log in'}
            </Button>
          </motion.div>

          <motion.ul
            className={styles.chips}
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 1.05 } } }}
          >
            {CHIPS.map(({ icon: Icon, label }) => (
              <motion.li
                key={label}
                className={styles.chip}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.4 } } }}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </motion.li>
            ))}
          </motion.ul>
        </div>

        <motion.div
          ref={visualRef}
          className={styles.visual}
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.35, ease: EASE_OUT }}
        >
          <div className={styles.halo} aria-hidden="true" />
          {ORBS.map((o) => (
            <div
              key={o.key}
              className={`${styles.orbParallax} ${styles[o.className]}`}
              style={{ '--depth': `${o.depth}px` }}
              aria-hidden="true"
            >
              <div className={styles.orbFloat}>
                <AgentAvatar agentKey={o.key} size={o.size} state="active" />
              </div>
            </div>
          ))}
          <div className={styles.demoWrap}>
            <MiniDemo />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
