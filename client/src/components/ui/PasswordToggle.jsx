import { Eye, EyeOff } from 'lucide-react';
import styles from '../../pages/Auth.module.css';

/** Show/hide password button that sits inside the password Input. */
export default function PasswordToggle({ visible, onToggle }) {
  return (
    <button
      type="button"
      className={styles.eye}
      onClick={onToggle}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
    >
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );
}
