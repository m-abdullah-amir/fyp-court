import clsx from 'clsx';
import styles from './Spinner.module.css';

/** Small circular loader. `label` is read by screen readers. */
export default function Spinner({ size = 18, label = 'Loading', className }) {
  return (
    <span className={clsx(styles.wrap, className)} role="status" aria-label={label}>
      <svg className={clsx(styles.svg, 'keep-motion')} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}
