// Small formatting helpers shared by many components.

/** FYP label bands (same rule as the server, used for previews and colour). */
export function fypLabel(score) {
  if (score == null) return '';
  if (score >= 80) return 'Excellent FYP';
  if (score >= 65) return 'Solid FYP';
  if (score >= 45) return 'Promising with changes';
  return 'Needs rework';
}

/** Colour token for a score: <45 danger, 45-64 warn, 65-79 accent, 80+ success. */
export function scoreColor(score) {
  if (score == null) return 'var(--muted)';
  if (score >= 80) return 'var(--success)';
  if (score >= 65) return 'var(--accent)';
  if (score >= 45) return 'var(--warn)';
  return 'var(--danger)';
}

export function scoreHex(score) {
  if (score >= 80) return '#34D399';
  if (score >= 65) return '#22D3EE';
  if (score >= 45) return '#FBBF24';
  return '#F87171';
}

const rtf = typeof Intl !== 'undefined' && Intl.RelativeTimeFormat
  ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  : null;

/** "5 minutes ago", "yesterday", or "12 Dec 2026" for older dates. */
export function formatRelative(iso) {
  const date = new Date(iso);
  const diffSec = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  if (!rtf || abs > 6 * 86400) return formatDate(iso);
  if (abs < 45) return 'just now';
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  return rtf.format(Math.round(diffSec / 86400), 'day');
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "05:00 tomorrow" or "23:30 today" in the user's local time zone. */
export function formatResetTime(iso) {
  if (!iso) return '';
  const reset = new Date(iso);
  const now = new Date();
  const time = reset.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const sameDay = reset.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay) return `${time} today`;
  if (reset.toDateString() === tomorrow.toDateString()) return `${time} tomorrow`;
  return `${time} on ${reset.toLocaleDateString(undefined, { weekday: 'long' })}`;
}

/** 83000 ms -> "01:23" */
export function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const STATUS_LABELS = {
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  interrupted: 'Interrupted',
};

export function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
}
