import clsx from 'clsx';
import styles from './Badge.module.css';

/** Pill label. tone: neutral | primary | success | warn | danger | accent. `dot` draws a coloured dot. */
export default function Badge({ tone = 'neutral', mono = false, dot, size = 'md', icon: Icon, className, children, ...rest }) {
  return (
    <span className={clsx(styles.badge, styles[tone], styles[size], mono && styles.mono, className)} {...rest}>
      {dot && <span className={styles.dot} style={{ background: dot, boxShadow: `0 0 10px ${dot}` }} aria-hidden="true" />}
      {Icon && <Icon size={size === 'sm' ? 12 : 14} aria-hidden="true" />}
      {children}
    </span>
  );
}
