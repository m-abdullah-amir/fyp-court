import { motion } from 'framer-motion';
import { History, Layers } from 'lucide-react';
import Card from '../ui/Card.jsx';
import ProviderBadge from '../ui/ProviderBadge.jsx';
import ScoreGauge from '../verdict/ScoreGauge.jsx';
import CategoryBar from '../verdict/CategoryBar.jsx';
import InsightCard from '../verdict/InsightCard.jsx';
import ImprovementCard from '../verdict/ImprovementCard.jsx';
import SectionHeading from './SectionHeading.jsx';
import { useInView } from '../../hooks/useInView.js';
import { fadeUp, stagger } from '../../lib/motion.js';
import shared from './Landing.module.css';
import styles from './BentoGrid.module.css';

// Static sample verdict for "Campus Lost and Found Portal" (looks exactly like the real result).
const SAMPLE_BARS = [
  { label: 'Originality', score: 11, max: 20, reason: 'Lost-and-found boards exist; image matching is the fresh angle.' },
  { label: 'Problem relevance', score: 16, max: 20, reason: 'Every campus has this problem and the users are easy to reach.' },
  { label: 'Technical depth', score: 17, max: 25, reason: 'Image similarity search adds real substance beyond CRUD.' },
  { label: 'Feasibility', score: 17, max: 20, reason: 'Familiar stack, no hardware, data can be collected on campus.' },
  { label: 'Scope and evaluation', score: 11, max: 15, reason: 'Needs a clear match-accuracy metric and a pilot plan.' },
];
const SAMPLE_ADVANTAGES = [
  'Solves a problem every student has felt, so the demo lands instantly.',
  'Image matching turns a simple board into a real engineering challenge.',
  'Easy to pilot with campus security and measure returned items.',
];
const SAMPLE_IMPROVEMENTS = [
  { title: 'Add image-similarity matching', detail: 'Use a pretrained embedding model to suggest likely matches between lost and found posts.', impact: 'high' },
  { title: 'Define a success metric', detail: 'Track the share of items returned within 7 days during a one-month pilot.', impact: 'medium' },
];

export default function BentoGrid() {
  const [gaugeRef, gaugeInView] = useInView({ threshold: 0.4 });
  const total = SAMPLE_BARS.reduce((s, b) => s + b.score, 0);

  return (
    <section id="results" className={shared.section} aria-labelledby="results-title">
      <div className="container">
        <SectionHeading
          id="results-title"
          eyebrow="What you get"
          title="A verdict you can actually act on"
          text="Not just a number. A breakdown across five categories, the honest pros and cons, and fixes sorted by impact."
        />
        <motion.div
          className={styles.bento}
          variants={stagger(0.1)}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.15 }}
        >
          <motion.div variants={fadeUp} className={styles.scoreCell}>
            <Card className={styles.scoreCard}>
              <span className="gradient-ring" aria-hidden="true" />
              <div ref={gaugeRef} className={styles.gaugeWrap}>
                <span className="eyebrow">Sample verdict</span>
                <ScoreGauge score={total} size={200} start={gaugeInView} />
                <p className={styles.sampleTitle}>Campus Lost and Found Portal</p>
              </div>
              <div className={styles.bars}>
                {SAMPLE_BARS.map((b, i) => <CategoryBar key={b.label} {...b} index={i} start={gaugeInView} />)}
              </div>
            </Card>
          </motion.div>

          <motion.div variants={fadeUp} className={styles.advCell}>
            <InsightCard title="Advantages" tone="success" items={SAMPLE_ADVANTAGES} />
          </motion.div>

          <motion.div variants={fadeUp} className={styles.impCell}>
            <Card className={styles.impCard}>
              <h3 className={styles.cellTitle}>How to improve it</h3>
              <div className={styles.impList}>
                {SAMPLE_IMPROVEMENTS.map((imp, i) => <ImprovementCard key={imp.title} index={i} compact {...imp} />)}
              </div>
            </Card>
          </motion.div>

          <motion.div variants={fadeUp} className={styles.provCell}>
            <Card className={styles.smallCard}>
              <span className={styles.smallIcon} aria-hidden="true"><Layers size={20} /></span>
              <h3 className={styles.cellTitle}>Every answer is labelled</h3>
              <p>See which AI answered each turn. If one is busy, the panel switches provider and tells you.</p>
              <div className={styles.badges}>
                <ProviderBadge provider="gemini" size="md" />
                <ProviderBadge provider="groq" size="md" />
                <ProviderBadge provider="openrouter" size="md" />
              </div>
            </Card>
          </motion.div>

          <motion.div variants={fadeUp} className={styles.histCell}>
            <Card className={styles.smallCard}>
              <span className={styles.smallIcon} aria-hidden="true"><History size={20} /></span>
              <h3 className={styles.cellTitle}>Saved to your history</h3>
              <p>Every debate and transcript is kept. Improve the idea, re-run it and watch the score climb.</p>
              <div className={styles.delta}>
                <span className="mono">64</span>
                <span className={styles.arrow} aria-hidden="true">→</span>
                <span className="mono">76</span>
                <span className={styles.plus}>+12</span>
              </div>
            </Card>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
