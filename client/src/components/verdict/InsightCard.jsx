import { motion } from 'framer-motion';
import { Ban, Lightbulb, ThumbsUp, TriangleAlert } from 'lucide-react';
import Card from '../ui/Card.jsx';
import { fadeUp, stagger } from '../../lib/motion.js';
import styles from './InsightCard.module.css';

const TONES = {
  success: { icon: ThumbsUp, color: 'var(--success)' },
  danger: { icon: TriangleAlert, color: 'var(--danger)' },
  primary: { icon: Lightbulb, color: 'var(--primary-2)' },
  warn: { icon: Ban, color: 'var(--warn)' },
};

/** Advantages / disadvantages / why consider / why not: coloured icon chip, title, staggered list. */
export default function InsightCard({ title, items = [], tone = 'success', show, className }) {
  const { icon: Icon, color } = TONES[tone] ?? TONES.success;
  return (
    <Card accent={color} className={`${styles.card} ${className ?? ''}`}>
      <div className={styles.head}>
        <span className={styles.chip} style={{ '--tone': color }} aria-hidden="true">
          <Icon size={18} />
        </span>
        <h3 className={styles.title}>{title}</h3>
        <span className={styles.count} aria-label={`${items.length} points`}>{items.length}</span>
      </div>
      <motion.ul
        className={styles.list}
        variants={stagger(0.07, 0.1)}
        initial="hidden"
        // `show` lets the verdict reveal sequence decide when the list animates; otherwise on scroll.
        {...(show === undefined
          ? { whileInView: 'show', viewport: { once: true, amount: 0.15 } }
          : { animate: show ? 'show' : 'hidden' })}
      >
        {items.map((item, i) => (
          <motion.li key={i} variants={fadeUp} className={styles.item}>
            <span className={styles.bullet} style={{ '--tone': color }} aria-hidden="true" />
            <span>{item}</span>
          </motion.li>
        ))}
      </motion.ul>
    </Card>
  );
}
