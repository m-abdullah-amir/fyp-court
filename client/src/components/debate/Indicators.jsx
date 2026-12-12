import styles from './Indicators.module.css';

/** Three bouncing dots shown while an agent "thinks". */
export function ThinkingDots({ color = 'currentColor', label }) {
  return (
    <span className={styles.thinking} style={{ '--dot': color }}>
      <span className={styles.dots} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {label && <span className={styles.thinkingLabel}>{label}</span>}
    </span>
  );
}

/** Tiny waveform next to the speaker's name while text is streaming. */
export function Equalizer({ color = 'currentColor' }) {
  return (
    <span className={styles.eq} style={{ '--eq': color }} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
