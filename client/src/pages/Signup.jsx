import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CircleAlert } from 'lucide-react';
import clsx from 'clsx';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';
import PasswordToggle from '../components/ui/PasswordToggle.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useShake } from '../hooks/useShake.js';
import { useToast } from '../context/ToastContext.jsx';
import { redirectTarget } from './Login.jsx';
import {
  STRENGTH_LABELS, cleanText, passwordStrength, validateEmail, validateName, validatePassword,
} from '../lib/validators.js';
import styles from './Auth.module.css';

const STRENGTH_COLORS = ['var(--danger)', 'var(--danger)', 'var(--warn)', 'var(--accent)', 'var(--success)'];

export default function Signup() {
  const { signup, status } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const target = redirectTarget(location);

  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const submittingRef = useRef(false);
  const refs = { name: useRef(null), email: useRef(null), password: useRef(null) };
  const { shaking, shake, onAnimationEnd } = useShake();

  if (status === 'authed' && !submittingRef.current) return <Navigate to={target} replace />;

  const errors = {
    name: validateName(values.name),
    email: validateEmail(values.email),
    password: validatePassword(values.password, { forSignup: true }),
  };
  const visibleError = (f) => serverErrors[f] || (touched[f] || submitted ? errors[f] : null);
  const strength = passwordStrength(values.password);

  const update = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setServerErrors((s) => ({ ...s, [field]: undefined }));
    setFormError('');
  };
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }));

  async function onSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    const firstInvalid = ['name', 'email', 'password'].find((f) => errors[f]);
    if (firstInvalid) {
      shake();
      refs[firstInvalid].current?.focus();
      return;
    }
    setLoading(true);
    submittingRef.current = true;
    try {
      await signup(cleanText(values.name), cleanText(values.email), values.password);
      toast.success('Welcome to the panel', 'Your account is ready. Let’s debate your first idea.');
      setLeaving(true);
      setTimeout(() => navigate(target, { replace: true }), 240);
    } catch (err) {
      submittingRef.current = false;
      setLoading(false);
      shake();
      if (err.code === 'NETWORK_ERROR') toast.error("Can't reach the server", 'Check your connection and try again.');
      else if (err.fields) setServerErrors(err.fields);
      else setFormError(err.message);
    }
  }

  return (
    <AuthLayout>
      <motion.div
        className={clsx(styles.card, shaking && styles.shake)}
        onAnimationEnd={onAnimationEnd}
        animate={{ opacity: leaving ? 0 : 1, y: leaving ? -10 : 0, scale: leaving ? 0.98 : 1 }}
        transition={{ duration: 0.24 }}
      >
        <div className={styles.head}>
          <span className="eyebrow">Free, no card needed</span>
          <h1 className={styles.title}>Create your account</h1>
          <p>Your debates and verdicts are saved so you can come back to them.</p>
        </div>

        {formError && (
          <div className={styles.formError} role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            {formError}
          </div>
        )}

        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <Input
            ref={refs.name}
            label="Full name"
            name="name"
            autoComplete="name"
            placeholder="Ayesha Khan"
            value={values.name}
            onChange={update('name')}
            onBlur={blur('name')}
            error={visibleError('name')}
          />
          <Input
            ref={refs.email}
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@university.edu"
            value={values.email}
            onChange={update('email')}
            onBlur={blur('email')}
            error={visibleError('email')}
          />
          <Input
            ref={refs.password}
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="new-password"
            value={values.password}
            onChange={update('password')}
            onBlur={blur('password')}
            error={visibleError('password')}
            hint="At least 8 characters with a letter and a number."
            endAdornment={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
          />
          <div className={styles.strength} aria-live="polite">
            <div className={styles.bars} aria-hidden="true">
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className={styles.bar}>
                  <span
                    className={styles.barFill}
                    style={{ transform: `scaleX(${strength >= n ? 1 : 0})`, background: STRENGTH_COLORS[strength] }}
                  />
                </span>
              ))}
            </div>
            <span className={styles.strengthLabel}>
              {values.password ? STRENGTH_LABELS[strength] : ''}
              <span className="sr-only">{values.password ? ` password strength` : ''}</span>
            </span>
          </div>
          <Button type="submit" size="lg" block loading={loading} iconRight={ArrowRight} className={styles.submit}>
            Create account
          </Button>
        </form>

        <p className={styles.alt}>
          Already have an account? <Link to="/login" state={location.state}>Log in</Link>
        </p>
      </motion.div>
    </AuthLayout>
  );
}
