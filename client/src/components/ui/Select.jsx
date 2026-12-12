import { useId } from 'react';
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import FieldMessage from './FieldMessage.jsx';
import styles from './Field.module.css';

/** Native <select> (fully accessible) styled as a glass field. Label is always floated. */
export default function Select({ ref, id, label, error, hint, options, className, ...rest }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;

  return (
    <div className={clsx(styles.field, error && styles.invalid, className)} data-filled="">
      <div className={styles.control}>
        <select
          ref={ref}
          id={inputId}
          className={clsx(styles.input, styles.select)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          {...rest}
        >
          {options.map((opt) => {
            const value = typeof opt === 'string' ? opt : opt.value;
            const text = typeof opt === 'string' ? opt : opt.label;
            return <option key={value} value={value}>{text}</option>;
          })}
        </select>
        <label htmlFor={inputId} className={styles.label}>{label}</label>
        <ChevronDown className={styles.chevron} size={18} aria-hidden="true" />
      </div>
      <FieldMessage id={msgId} error={error} hint={hint} />
    </div>
  );
}
