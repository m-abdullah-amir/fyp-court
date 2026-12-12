import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import clsx from 'clsx';
import styles from './ScoreDelta.module.css';

/** "Previous 64 to now 76 (+12)" with an arrow: shown when a debate is a re-run of an earlier one. */
export default function ScoreDelta({ from, to, className }) {
  if (from == null || to == null) return null;
  const diff = to - from;
  const tone = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : ArrowRight;
  const sign = diff > 0 ? '+' : '';

  return (
    <span
      className={clsx(styles.delta, styles[tone], className)}
      aria-label={`Previous score ${from}, now ${to}, a change of ${sign}${diff}`}
    >
      <Icon size={15} aria-hidden="true" />
      <span>
        Previous <b>{from}</b> to now <b>{to}</b>
      </span>
      <span className={styles.diff}>
        ({sign}
        {diff})
      </span>
    </span>
  );
}
