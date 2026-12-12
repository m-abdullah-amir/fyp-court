import { motion } from 'framer-motion';
import { fadeUp, stagger } from '../../lib/motion.js';
import styles from './Landing.module.css';

/** Eyebrow + heading + one line of copy, fading up when scrolled into view. */
export default function SectionHeading({ eyebrow, title, text, id }) {
  return (
    <motion.div
      className={styles.heading}
      variants={stagger(0.08)}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.4 }}
    >
      <motion.span variants={fadeUp} className="eyebrow">{eyebrow}</motion.span>
      <motion.h2 variants={fadeUp} id={id} className={styles.title}>{title}</motion.h2>
      {text && <motion.p variants={fadeUp} className={styles.text}>{text}</motion.p>}
    </motion.div>
  );
}
