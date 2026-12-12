import { motion } from 'framer-motion';
import { MessagesSquare, PenLine, Trophy } from 'lucide-react';
import Card from '../ui/Card.jsx';
import SectionHeading from './SectionHeading.jsx';
import { useInView } from '../../hooks/useInView.js';
import { EASE_OUT, fadeUp, stagger } from '../../lib/motion.js';
import shared from './Landing.module.css';
import styles from './HowItWorks.module.css';

const STEPS = [
  {
    icon: PenLine,
    title: 'Submit your idea',
    text: 'Five short fields: the title, the problem, your users, your stack and the domain. Or tap an example to see it in action.',
    color: 'var(--primary-2)',
  },
  {
    icon: MessagesSquare,
    title: 'Watch the panel debate',
    text: 'Nova, Rex and Atlas argue it out over two live rounds, each one running on a different AI model.',
    color: 'var(--accent)',
  },
  {
    icon: Trophy,
    title: 'Get your verdict and fixes',
    text: 'Sage scores it out of 100 across five categories and lists the changes that would raise it the most.',
    color: 'var(--sage-gold)',
  },
];

export default function HowItWorks() {
  const [lineRef, lineInView] = useInView({ threshold: 0.4 });
  return (
    <section id="how" className={shared.section} aria-labelledby="how-title">
      <div className="container">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="From idea to verdict in about a minute"
          text="No sign-up forms to wade through, no essays to write. Describe the project like you would to a friend."
        />
        <div ref={lineRef} className={styles.wrap}>
          {/* Timeline track above the cards: a line that draws across, with a lit node per step */}
          <div className={styles.track} aria-hidden="true">
            <div className={styles.line}>
              <motion.span
                className={styles.lineFill}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: lineInView ? 1 : 0 }}
                transition={{ duration: 1.2, delay: 0.2, ease: EASE_OUT }}
              />
            </div>
            {STEPS.map((step, i) => (
              <motion.span
                key={step.title}
                className={styles.node}
                style={{ left: `${((i * 2 + 1) / 6) * 100}%`, '--c': step.color }}
                initial={{ opacity: 0.25, scale: 0.8 }}
                animate={lineInView ? { opacity: 1, scale: 1 } : { opacity: 0.25, scale: 0.8 }}
                transition={{ duration: 0.4, delay: 0.2 + i * 0.5, ease: EASE_OUT }}
              >
                {i + 1}
              </motion.span>
            ))}
          </div>
          <motion.ol
            className={styles.steps}
            variants={stagger(0.1)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.3 }}
          >
            {STEPS.map(({ icon: Icon, title, text, color }, i) => (
              <motion.li key={title} variants={fadeUp} className={styles.stepItem}>
                <Card accent={color} interactive className={styles.step}>
                  <div className={styles.top}>
                    <span className={styles.icon} style={{ '--c': color }} aria-hidden="true"><Icon size={22} /></span>
                    <span className={styles.num}>0{i + 1}</span>
                  </div>
                  <h3 className={styles.stepTitle}>{title}</h3>
                  <p>{text}</p>
                </Card>
              </motion.li>
            ))}
          </motion.ol>
        </div>
      </div>
    </section>
  );
}
