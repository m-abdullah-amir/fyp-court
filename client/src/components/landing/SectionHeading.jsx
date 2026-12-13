import styles from './SectionHeading.module.css';

/** A short label, the section title and one line of copy. Static: sections never fade up on scroll. */
export default function SectionHeading({ kicker, title, text, id }) {
  return (
    <div className={styles.heading}>
      {kicker && <p className={styles.kicker}>{kicker}</p>}
      <h2 id={id} className={styles.title}>{title}</h2>
      {text && <p className={styles.text}>{text}</p>}
    </div>
  );
}
