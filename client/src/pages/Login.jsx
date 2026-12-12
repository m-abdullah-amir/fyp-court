import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CircleAlert, UserRound } from 'lucide-react';
import clsx from 'clsx';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';
import PasswordToggle from '../components/ui/PasswordToggle.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useShake } from '../hooks/useShake.js';
import { useToast } from '../context/ToastContext.jsx';
import { cleanText, validateEmail, validatePassword } from '../lib/validators.js';
import styles from './Auth.module.css';

/** Where to go after logging in: the protected page the user originally asked for, or New Debate. */
export function redirectTarget(location) {
  const from = location.state?.from;
  return from?.pathname ? `${from.pathname}${from.search ?? ''}` : '/new';
}

export default function Login() {
  const { login, status } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const target = redirectTarget(location);

  const [values, setValues] = useState({ email: '', password: '' });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const submittingRef = useRef(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const { shaking, shake, onAnimationEnd } = useShake();

  // Already logged in (and not in the middle of our own success animation)? Skip this page.
  if (status === 'authed' && !submittingRef.current) return <Navigate to={target} replace />;

  const errors = { email: validateEmail(values.email), password: validatePassword(values.password) };
  const visibleError = (f) => (touched[f] || submitted ? errors[f] : null);

  const update = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setFormError('');
  };

  async function onSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    if (errors.email || errors.password) {
      shake();
      (errors.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    setLoading(true);
    submittingRef.current = true;
    try {
      await login(cleanText(values.email), values.password);
      setLeaving(true); // fade the card out, then route with the page transition
      setTimeout(() => navigate(target, { replace: true }), 240);
    } catch (err) {
      submittingRef.current = false;
      setLoading(false);
      shake();
      if (err.code === 'NETWORK_ERROR') toast.error("Can't reach the server", 'Check your connection and try again.');
      else setFormError(err.message || 'Invalid email or password.');
    }
  }

  function fillDemo() {
    setValues({ email: 'demo@fypdebate.dev', password: 'Demo@12345' });
    setFormError('');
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
          <span className="eyebrow">Welcome back</span>
          <h1 className={styles.title}>Log in to the panel</h1>
          <p>Start a new debate or pick up where you left off.</p>
        </div>

        {formError && (
          <div className={styles.formError} role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            {formError}
          </div>
        )}

        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <Input
            ref={emailRef}
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@university.edu"
            value={values.email}
            onChange={update('email')}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            error={visibleError('email')}
          />
          <Input
            ref={passwordRef}
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            value={values.password}
            onChange={update('password')}
            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
            error={visibleError('password')}
            endAdornment={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
          />
          <Button type="submit" size="lg" block loading={loading} iconRight={ArrowRight} className={styles.submit}>
            Log in
          </Button>
        </form>

        <button type="button" className={styles.demo} onClick={fillDemo}>
          <UserRound size={15} aria-hidden="true" /> Use the demo account
        </button>

        <p className={styles.alt}>
          New here? <Link to="/signup" state={location.state}>Create an account</Link>
        </p>
      </motion.div>
    </AuthLayout>
  );
}
