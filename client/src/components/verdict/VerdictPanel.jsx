import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import ScoreGauge from './ScoreGauge.jsx';
import CategoryBar from './CategoryBar.jsx';
import InsightCard from './InsightCard.jsx';
import ImprovementCard from './ImprovementCard.jsx';
import ScoreDelta from './ScoreDelta.jsx';
import AgentAvatar from '../debate/AgentAvatar.jsx';
import ProviderBadge from '../ui/ProviderBadge.jsx';
import Card from '../ui/Card.jsx';
import { DISCLAIMER } from '../../lib/site.js';
import { EASE_OUT } from '../../lib/motion.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import styles from './VerdictPanel.module.css';

export const CATEGORY_LABELS = {
  originality: 'Originality and novelty',
  relevance: 'Problem relevance and impact',
  technical: 'Technical depth',
  feasibility: 'Feasibility in one year',
  scope: 'Scope and evaluation plan',
};
const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS);

// Reveal sequence (live): gauge (1.8 s) -> label -> bars one by one -> insight cards -> improvements.
const PHASES = { gauge: 0, bars: 1, insights: 2, improvements: 3 };
const GAUGE_DELAY = 0.35;

const rise = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
};
const group = (gap) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap } },
});

/**
 * Titan's verdict: score gauge, category bars, four insight cards, improvements and the disclaimer.
 * `live` runs the full choreographed reveal (Debate Room); otherwise sections animate as they scroll
 * into view (detail page) without replaying the debate.
 */
export default function VerdictPanel({ verdict, parent, live = false, addedImprovements, onToggleImprovement, children }) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState(live && !reduced ? PHASES.gauge : PHASES.improvements);

  useEffect(() => {
    if (phase === PHASES.bars) {
      const t = setTimeout(() => setPhase(PHASES.insights), 5 * 120 + 700);
      return () => clearTimeout(t);
    }
    if (phase === PHASES.insights) {
      const t = setTimeout(() => setPhase(PHASES.improvements), 750);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [phase]);

  const reveal = (at) =>
    live
      ? { initial: 'hidden', animate: phase >= at ? 'show' : 'hidden' }
      : { initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.1 } };

  const scores = verdict.categoryScores ?? {};

  return (
    <section className={styles.panel} aria-labelledby="verdict-heading">
      <h2 id="verdict-heading" className="sr-only">
        Verdict: {verdict.totalScore} out of 100, {verdict.fypLabel}
      </h2>

      <div className={styles.top}>
        <motion.div variants={rise} initial="hidden" animate="show">
          <Card className={styles.scoreCard} spotlight={false}>
            <span className="gradient-ring" aria-hidden="true" />
            <p className="eyebrow">Titan&apos;s verdict</p>
            <div className={styles.gaugeWrap}>
              <ScoreGauge
                score={verdict.totalScore}
                label={verdict.fypLabel}
                size={230}
                delay={live ? GAUGE_DELAY : 0.15}
                celebrate={live}
                onDone={() => setPhase((p) => Math.max(p, PHASES.bars))}
              />
              {parent && <ScoreDelta from={parent.totalScore} to={verdict.totalScore} className={styles.delta} />}
            </div>
            <div className={styles.judgedBy}>
              <AgentAvatar agentKey="judge" size={26} state="active" />
              <span>Judged by Titan</span>
              {verdict.provider && <ProviderBadge provider={verdict.provider} model={verdict.model} />}
            </div>
          </Card>
        </motion.div>

        <motion.div variants={rise} initial="hidden" animate="show" transition={{ delay: 0.12 }}>
          <Card className={styles.summaryCard} spotlight={false}>
            <p className="eyebrow">In short</p>
            <p className={styles.summary}>{verdict.summary}</p>
            <div className={styles.bars}>
              {CATEGORY_ORDER.map((key, i) =>
                scores[key] ? (
                  <CategoryBar
                    key={key}
                    index={i}
                    label={CATEGORY_LABELS[key]}
                    score={scores[key].score}
                    max={scores[key].max}
                    reason={scores[key].reason}
                    start={phase >= PHASES.bars}
                  />
                ) : null,
              )}
            </div>
          </Card>
        </motion.div>
      </div>

      <motion.div className={styles.insights} variants={group(0.1)} {...reveal(PHASES.insights)}>
        <motion.div variants={rise}>
          <InsightCard title="Advantages" tone="success" items={verdict.advantages} show={live ? phase >= PHASES.insights : undefined} />
        </motion.div>
        <motion.div variants={rise}>
          <InsightCard title="Disadvantages" tone="danger" items={verdict.disadvantages} show={live ? phase >= PHASES.insights : undefined} />
        </motion.div>
        <motion.div variants={rise}>
          <InsightCard title="Why consider it" tone="primary" items={verdict.whyConsider} show={live ? phase >= PHASES.insights : undefined} />
        </motion.div>
        <motion.div variants={rise}>
          <InsightCard title="Why not consider it" tone="warn" items={verdict.whyNotConsider} show={live ? phase >= PHASES.insights : undefined} />
        </motion.div>
      </motion.div>

      <motion.section className={styles.improvements} variants={group(0.08)} {...reveal(PHASES.improvements)} aria-labelledby="improvements-heading">
        <motion.div variants={rise} className={styles.sectionHead}>
          <h3 id="improvements-heading" className={styles.sectionTitle}>How to make it stronger</h3>
          <p className={styles.sectionSub}>Sorted by impact. {onToggleImprovement ? 'Add the ones you like to your idea, then re-run the debate.' : ''}</p>
        </motion.div>
        <div className={styles.improvementList}>
          {verdict.improvements.map((imp, i) => (
            <motion.div key={`${i}-${imp.title}`} variants={rise}>
              <ImprovementCard
                index={i}
                title={imp.title}
                detail={imp.detail}
                impact={imp.impact}
                added={addedImprovements?.has(imp.title)}
                onToggle={onToggleImprovement ? () => onToggleImprovement(imp.title) : undefined}
              />
            </motion.div>
          ))}
        </div>
      </motion.section>

      <motion.p className={styles.disclaimer} variants={rise} {...reveal(PHASES.improvements)}>
        <Info size={16} aria-hidden="true" />
        {DISCLAIMER}
      </motion.p>

      {children}
    </section>
  );
}
