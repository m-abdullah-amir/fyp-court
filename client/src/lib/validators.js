// Client-side validation. These rules mirror server/src/middleware/validate.js exactly,
// so users get instant inline errors; the server re-checks everything (it is authoritative).

export const DOMAINS = [
  'AI/ML', 'Web', 'Mobile', 'IoT', 'Cybersecurity', 'Data Science',
  'Blockchain', 'Game Dev', 'Healthcare', 'Education', 'Other',
];

// Strip control characters (keep newlines in multi-line fields) and trim.
export function cleanText(value, { multiline = false } = {}) {
  if (typeof value !== 'string') return '';
  let v = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  v = multiline ? v.replace(/\r\n?/g, '\n') : v.replace(/[\r\n\t]+/g, ' ');
  return v.trim();
}

export const IDEA_RULES = {
  title: { label: 'Project title', min: 3, max: 100 },
  // Required unless a project PDF is attached; then it is an optional note (no minimum).
  problem: { label: 'Problem', min: 30, max: 600, multiline: true },
  targetUsers: { label: 'Target users', min: 3, max: 200 },
  // Optional: many students have not chosen their stack yet. Empty means "not decided yet".
  techStack: { label: 'Planned technologies', min: 3, max: 200, optional: true },
};

/** Project PDFs: checked here first, then again by the server. */
export const PDF_RULES = { maxBytes: 4 * 1024 * 1024, maxMb: 4, maxPages: 60 };
export const NOT_DECIDED = 'Not decided yet';
export const PROBLEM_OR_PDF = 'Upload your project PDF, or describe the problem it solves.';

function checkLength(value, { label, min, max, multiline, optional }) {
  const v = cleanText(value, { multiline });
  if (!v) return optional ? null : `${label} is required.`;
  if (v.length < min) return `${label} must be at least ${min} characters.`;
  if (v.length > max) return `${label} must be at most ${max} characters.`;
  return null;
}

/** `idea` is the whole form: the problem depends on whether a PDF is attached. */
export function validateIdeaField(name, value, idea = {}) {
  if (name === 'domain') return DOMAINS.includes(value) ? null : 'Pick a domain.';
  if (name === 'problem') {
    const v = cleanText(value, { multiline: true });
    if (v.length > IDEA_RULES.problem.max) return `Problem must be at most ${IDEA_RULES.problem.max} characters.`;
    if (idea.document) return null;
    if (!v) return PROBLEM_OR_PDF;
  }
  const rule = IDEA_RULES[name];
  return rule ? checkLength(value, rule) : null;
}

export function validateIdea(idea) {
  const errors = {};
  for (const name of [...Object.keys(IDEA_RULES), 'domain']) {
    const err = validateIdeaField(name, idea[name], idea);
    if (err) errors[name] = err;
  }
  return errors;
}

export function cleanIdea(idea) {
  return {
    title: cleanText(idea.title),
    problem: cleanText(idea.problem, { multiline: true }),
    targetUsers: cleanText(idea.targetUsers),
    techStack: cleanText(idea.techStack),
    domain: idea.domain,
    document: idea.document ? { name: idea.document.name, brief: idea.document.brief } : null,
  };
}

/** A file the student picked: null if it can be sent, or the reason it can't. */
export function checkPdfFile(file) {
  if (!file) return 'Choose a PDF to upload.';
  const looksPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!looksPdf) return 'That file is not a PDF. Export your proposal as a PDF and try again.';
  if (file.size > PDF_RULES.maxBytes) return `This PDF is over ${PDF_RULES.maxMb} MB. Export a smaller copy (without large images), or describe your project instead.`;
  if (file.size === 0) return 'That file is empty.';
  return null;
}

// ---- Auth ----
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email) {
  const v = cleanText(email);
  if (!v) return 'Email is required.';
  if (v.length > 254 || !EMAIL_RE.test(v)) return 'Enter a valid email address.';
  return null;
}

export function validateName(name) {
  const v = cleanText(name);
  if (!v) return 'Name is required.';
  if (v.length < 2) return 'Name must be at least 2 characters.';
  if (v.length > 60) return 'Name must be at most 60 characters.';
  return null;
}

export function validatePassword(pw, { forSignup = false } = {}) {
  if (!pw) return 'Password is required.';
  if (!forSignup) return null;
  if (pw.length < 8) return 'Password must be at least 8 characters.';
  if (pw.length > 72) return 'Password must be at most 72 characters.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Use at least one letter and one number.';
  return null;
}

/** 0-4 strength score for the meter on the signup form. */
export function passwordStrength(pw = '') {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < 8) score = Math.min(score, 1);
  return Math.min(score, 4);
}

export const STRENGTH_LABELS = ['Too short', 'Weak', 'Okay', 'Strong', 'Excellent'];
