import clsx from 'clsx';
import { Link } from 'react-router-dom';
import Spinner from './Spinner.jsx';
import styles from './Button.module.css';

const ICON_SIZE = { sm: 15, md: 17, lg: 19 };

/**
 * Button variants: primary | secondary | ghost | danger. Sizes: sm | md | lg.
 * Pass `to` to render a router Link that looks like a button.
 * While `loading`, a spinner replaces the label but the width stays fixed.
 */
export default function Button({
  ref,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  iconLeft: IconLeft,
  iconRight: IconRight,
  to,
  block = false,
  type = 'button',
  className,
  children,
  ...rest
}) {
  const cls = clsx(
    styles.btn,
    styles[variant],
    styles[size],
    block && styles.block,
    loading && styles.loading,
    !children && styles.iconOnly,
    className,
  );
  const iconSize = ICON_SIZE[size];

  const content = (
    <>
      <span className={styles.label}>
        {IconLeft && <IconLeft size={iconSize} aria-hidden="true" />}
        {children}
        {IconRight && <IconRight size={iconSize} aria-hidden="true" />}
      </span>
      {loading && (
        <span className={styles.spinner}>
          <Spinner size={iconSize} label="Working" />
        </span>
      )}
    </>
  );

  if (to) {
    return (
      <Link ref={ref} to={to} className={cls} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
}
