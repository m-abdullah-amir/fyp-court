import { useRef } from 'react';
import clsx from 'clsx';
import styles from './Card.module.css';

/**
 * Glass card. `accent` (a CSS colour) adds a glowing top edge and tints the hover glow.
 * `interactive` adds the hover lift. A soft spotlight follows the mouse pointer
 * (rAF-throttled, mouse only: disabled on touch devices).
 */
export default function Card({
  as: Tag = 'div',
  accent,
  interactive = false,
  spotlight = true,
  className,
  style,
  children,
  onPointerMove,
  ...rest
}) {
  const ref = useRef(null);
  const frame = useRef(0);

  function handlePointerMove(e) {
    onPointerMove?.(e);
    if (!spotlight || e.pointerType !== 'mouse') return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${clientX - rect.left}px`);
      el.style.setProperty('--my', `${clientY - rect.top}px`);
    });
  }

  return (
    <Tag
      ref={ref}
      data-card=""
      className={clsx(styles.card, interactive && styles.interactive, accent && styles.accent, className)}
      style={accent ? { '--card-accent': accent, ...style } : style}
      onPointerMove={handlePointerMove}
      {...rest}
    >
      {children}
    </Tag>
  );
}
