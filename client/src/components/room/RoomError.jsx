import { m } from 'framer-motion';
import Button from '../ui/Button.jsx';
import { formatResetTime } from '../../lib/format.js';
import { DUR } from '../../lib/motion.js';
import styles from './RoomError.module.css';

/** Calm error panel in the room: what happened and what to do next. Never a raw error. */
export default function RoomError({ error, onRetry, onEdit }) {
  const code = error?.code;
  let title = 'The debate stopped';
  let text = error?.message || 'Something went wrong. Please try again.';
  let canRetry = error?.retryable !== false;

  if (code === 'DAILY_LIMIT') {
    title = "That's all for today";
    text = `${error.message} The panel is back at ${formatResetTime(error.resetsAt)}.`;
    canRetry = false;
  } else if (code === 'DEBATE_RUNNING') {
    title = 'Another debate is still running';
    text = 'Let it finish, or cancel it in the other tab, then try again.';
  } else if (code === 'CANCELLED') {
    title = 'You stopped the debate';
  } else if (code === 'NETWORK_ERROR' || code === 'CONNECTION_LOST') {
    title = 'Connection lost';
  } else if (code === 'VALIDATION_ERROR') {
    title = 'The idea needs a fix';
    text = 'Some answers are not valid. Edit the idea and try again.';
    canRetry = false;
  }

  return (
    <m.section
      className={styles.error}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: DUR.small }}
      role="alert"
    >
      <h2 className={styles.errorTitle}>{title}</h2>
      <p className={styles.errorText}>{text}</p>
      <div className={styles.errorActions}>
        {canRetry && <Button onClick={onRetry}>Try again</Button>}
        <Button variant="secondary" onClick={onEdit}>Edit the idea</Button>
        <Button variant="ghost" to="/history">View history</Button>
      </div>
    </m.section>
  );
}
