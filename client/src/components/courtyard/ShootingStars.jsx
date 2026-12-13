import clsx from 'clsx';
import styles from './ShootingStars.module.css';

/**
 * Now and then a shooting star crosses the night sky: two streaks on different, long cycles, so it
 * never feels timed. The first crosses about 5 s after the page opens. Hidden with reduced motion.
 */
export default function ShootingStars({ className }) {
  return (
    <span className={clsx(styles.sky, className)} aria-hidden="true">
      <i className={clsx(styles.streak, styles.a)} />
      <i className={clsx(styles.streak, styles.b)} />
    </span>
  );
}
