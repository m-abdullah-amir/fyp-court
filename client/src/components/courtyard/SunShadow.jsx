import clsx from 'clsx';
import styles from './SunShadow.module.css';

/**
 * Sun through a wooden pergola: one oversized layer of hard-edged diagonal slats, moved with
 * transform only. Tilt 35deg in round 1, 55deg in rebuttals, gone at dusk.
 * `travel` (in px) slides the layer while a speech is revealed and stops when it ends, so the
 * shadows double as a progress cue. `instant` skips the transition (e.g. behind a full-screen title).
 */
export default function SunShadow({ angle = 35, travel = 0, visible = true, instant = false, className }) {
  return (
    <div className={clsx(styles.frame, !visible && styles.hidden, className)} aria-hidden="true">
      <div
        className={clsx(styles.slats, instant && styles.instant)}
        style={{ transform: `rotate(${angle}deg) translate3d(${travel}px, 0, 0)` }}
      />
    </div>
  );
}
