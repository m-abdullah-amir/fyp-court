import { Check, Plus } from 'lucide-react';
import clsx from 'clsx';
import Badge from '../ui/Badge.jsx';
import styles from './ImprovementCard.module.css';

const IMPACT = {
  high: { tone: 'danger', label: 'High impact' },
  medium: { tone: 'warn', label: 'Medium impact' },
  low: { tone: 'info', label: 'Low impact' },
};

/** Numbered suggestion with an impact badge and an optional "Add to my idea" toggle. */
export default function ImprovementCard({ index, title, detail, impact = 'medium', onToggle, added = false, compact = false }) {
  const meta = IMPACT[impact] ?? IMPACT.medium;
  return (
    <div className={clsx(styles.card, compact && styles.compact, added && styles.added)} data-card="">
      <span className={styles.num} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <div className={styles.body}>
        <div className={styles.top}>
          <h4 className={styles.title}>{title}</h4>
          <Badge tone={meta.tone} size="sm">{meta.label}</Badge>
        </div>
        {detail && <p className={styles.detail}>{detail}</p>}
        {onToggle && (
          <button
            type="button"
            className={clsx(styles.add, 'no-print')}
            onClick={onToggle}
            aria-pressed={added}
          >
            {added ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
            {added ? 'Added to my idea' : 'Add to my idea'}
          </button>
        )}
      </div>
    </div>
  );
}
