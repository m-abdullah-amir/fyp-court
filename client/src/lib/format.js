// Small formatting helpers shared by many components.

/** FYP label bands (same rule as the server, used for previews and colour). */
export function fypLabel(score) {
  if (score == null) return '';
  if (score >= 80) return 'Excellent FYP';
  if (score >= 65) return 'Solid FYP';
  if (score >= 45) return 'Promising with changes';
  return 'Needs rework';
}

/** Stamp colour band for a score: 0-44, 45-64, 65-79, 80+. */
export function scoreBand(score) {
  if (score == null) return null;
  if (score >= 80) return 'top';
  if (score >= 65) return 'good';
  if (score >= 45) return 'mid';
  return 'low';
}

/** Colour token for a score band. */
export function scoreColor(score) {
  const band = scoreBand(score);
  return band ? `var(--band-${band})` : 'var(--muted)';
}

/** The same band colours as hex (canvas confetti cannot read CSS variables). */
export function scoreHex(score) {
  return { top: '#5FD9A8', good: '#7DB8FF', mid: '#FFB347', low: '#FF8A5C' }[scoreBand(score)] ?? '#BDB3C4';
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
