import { useId } from 'react';
import clsx from 'clsx';
import FieldMessage from './FieldMessage.jsx';
import styles from './Field.module.css';

/** Text input with a visible label above it and an inline error below. */
export default function Input({ ref, id, label, labelHint, error, hint, endAdornment, className, ...rest }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;

  return (
    <div className={clsx(styles.field, error && styles.invalid, endAdornment && styles.withEnd, className)}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
        {labelHint && <span className={styles.labelHint}> {labelHint}</span>}
      </label>
      <div className={styles.control}>
        <input
          ref={ref}
          id={inputId}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          {...rest}
        />
        {endAdornment && <div className={styles.end}>{endAdornment}</div>}
      </div>
      <FieldMessage id={msgId} error={error} hint={hint} />
    </div>
  );
}
