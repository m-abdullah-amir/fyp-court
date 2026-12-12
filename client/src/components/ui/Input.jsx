import { useId } from 'react';
import clsx from 'clsx';
import FieldMessage from './FieldMessage.jsx';
import styles from './Field.module.css';

/** Text input with a floating label, glass background and inline error. */
export default function Input({ ref, id, label, error, hint, value, endAdornment, className, ...rest }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  const filled = value != null && String(value).length > 0;

  return (
    <div
      className={clsx(styles.field, error && styles.invalid, endAdornment && styles.withEnd, className)}
      data-filled={filled ? '' : undefined}
    >
      <div className={styles.control}>
        <input
          ref={ref}
          id={inputId}
          className={styles.input}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          {...rest}
        />
        <label htmlFor={inputId} className={styles.label}>{label}</label>
        {endAdornment && <div className={styles.end}>{endAdornment}</div>}
      </div>
      <FieldMessage id={msgId} error={error} hint={hint} />
    </div>
  );
}
