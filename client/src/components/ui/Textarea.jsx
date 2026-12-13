import { useId } from 'react';
import clsx from 'clsx';
import FieldMessage from './FieldMessage.jsx';
import styles from './Field.module.css';

/** Textarea with a visible label and a live character counter that turns amber near the limit. */
export default function Textarea({ ref, id, label, labelHint, error, hint, value = '', maxLength, className, ...rest }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  const counterId = `${inputId}-count`;
  const length = value.length;
  const near = maxLength && length >= maxLength * 0.9;
  const over = maxLength && length > maxLength;

  return (
    <div className={clsx(styles.field, error && styles.invalid, className)}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
        {labelHint && <span className={styles.labelHint}> {labelHint}</span>}
      </label>
      <div className={styles.control}>
        <textarea
          ref={ref}
          id={inputId}
          className={clsx(styles.input, styles.textarea)}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error || hint ? msgId : null, maxLength ? counterId : null].filter(Boolean).join(' ') || undefined}
          {...rest}
        />
      </div>
      <FieldMessage
        id={msgId}
        error={error}
        hint={hint}
        counter={
          maxLength ? (
            <span id={counterId} className={clsx(styles.counter, near && styles.counterNear, over && styles.counterOver)}>
              {length} / {maxLength}
            </span>
          ) : null
        }
      />
    </div>
  );
}
