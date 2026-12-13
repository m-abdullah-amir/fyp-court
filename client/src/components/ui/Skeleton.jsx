import clsx from 'clsx';
import styles from './Skeleton.module.css';

/** Placeholder block with a slow band of lamplight. Size it to match the real content so nothing jumps. */
export default function Skeleton({ width = '100%', height = 14, radius = 4, circle = false, className, style }) {
  return (
    <span
      aria-hidden="true"
      className={clsx(styles.skeleton, className)}
      style={{
        width: circle ? height : width,
        height,
        borderRadius: circle ? '50%' : radius,
        ...style,
      }}
    />
  );
}
