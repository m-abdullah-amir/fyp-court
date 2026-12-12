import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import AgentAvatar from '../debate/AgentAvatar.jsx';
import ScoreGauge from '../verdict/ScoreGauge.jsx';
import { AGENTS } from '../../lib/agents.js';
import { useInView } from '../../hooks/useInView.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { spring } from '../../lib/motion.js';
import styles from './MiniDemo.module.css';

// Pure front-end loop: no API calls. Three short lines type in sequence, then the gauge counts to 78.
const LINES = [
  { agent: 'advocate', text: 'Every lecture loses ten minutes to roll call. A camera that marks attendance solves a real, daily problem.' },
  { agent: 'skeptic', text: 'Face-recognition attendance is a very common FYP. What stops someone holding up a photo of a friend?' },
  { agent: 'engineer', text: 'Buildable in eight months if you scope it: one classroom, a liveness check, and a 50-student accuracy test.' },
];
const FINAL_SCORE = 78;
const EMPTY = { active: -1, thinking: false, typed: [0, 0, 0], showScore: false, cycle: 0 };
const FINAL = { active: 3, thinking: false, typed: LINES.map((l) => l.text.length), showScore: true, cycle: 0 };

export default function MiniDemo() {
  const reduced = useReducedMotion();
  const [ref, inView] = useInView({ once: false, threshold: 0.2 });
  const [s, setS] = useState(EMPTY);

  useEffect(() => {
    if (reduced) { setS(FINAL); return undefined; } // static final frame
    if (!inView) return undefined;

    let cancelled = false;
    const timers = new Set();
    const sleep = (ms) => new Promise((resolve) => {
      const t = setTimeout(() => { timers.delete(t); resolve(); }, ms);
      timers.add(t);
    });

    async function loop() {
      let cycle = 0;
      while (!cancelled) {
        cycle += 1;
        setS({ ...EMPTY, cycle });
        await sleep(700);
        for (let i = 0; i < LINES.length && !cancelled; i++) {
          setS((p) => ({ ...p, active: i, thinking: true }));
          await sleep(750);
          const len = LINES[i].text.length;
          for (let c = 2; c <= len + 1 && !cancelled; c += 2) {
            const n = Math.min(c, len);
            setS((p) => ({ ...p, thinking: false, typed: p.typed.map((v, k) => (k === i ? n : v)) }));
            await sleep(30);
          }
          await sleep(550);
        }
        if (cancelled) break;
        setS((p) => ({ ...p, active: 3, showScore: true }));
        await sleep(5200);
      }
    }
    loop();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [inView, reduced]);

  const avatarState = (i) => {
    if (s.active === 3) return i === 3 ? 'speaking' : 'idle';
    if (s.active !== i) return 'idle';
    return s.thinking ? 'thinking' : 'speaking';
  };

  return (
    <div ref={ref} className={styles.panel} aria-label="Animated preview of a panel debate" role="img">
      <div className={styles.header}>
        <span className={styles.live}><span className={styles.liveDot} />Live panel</span>
        <span className={styles.round}>Round 1 · Opening statements</span>
      </div>
      <p className={styles.idea}>Smart Attendance using Face Recognition</p>

      <div className={styles.seats} aria-hidden="true">
        {['advocate', 'skeptic', 'engineer', 'judge'].map((key, i) => (
          <AgentAvatar key={key} agentKey={key} size={38} state={avatarState(i)} />
        ))}
      </div>

      <div className={styles.feed} aria-hidden="true">
        {LINES.map((line, i) => {
          const visible = s.active >= i || s.typed[i] > 0;
          const agent = AGENTS[line.agent];
          const typing = s.active === i && !s.thinking && s.typed[i] < line.text.length;
          return (
            <AnimatePresence key={`${s.cycle}-${i}`}>
              {visible && (
                <motion.div
                  className={styles.bubble}
                  style={{ '--agent': agent.color }}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: spring }}
                >
                  <span className={styles.who}>{agent.name}</span>
                  {s.active === i && s.thinking ? (
                    <span className={styles.dots}><i /><i /><i /></span>
                  ) : (
                    <p className={styles.text}>
                      {line.text.slice(0, s.typed[i])}
                      {typing && <span className={styles.caret} />}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          );
        })}
      </div>

      <div className={clsx(styles.verdict, s.showScore && styles.verdictOn)} aria-hidden="true">
        <div className={styles.verdictText}>
          <span className={styles.sage}>Sage · Verdict</span>
          <span className={styles.sum}>Real problem, common idea. Liveness detection and a proper evaluation plan lift it.</span>
        </div>
        {s.showScore && <ScoreGauge key={s.cycle} score={FINAL_SCORE} size={104} duration={1.6} showLabel={false} />}
      </div>
    </div>
  );
}
