// Request-body validation with zod. The same rules are mirrored in client/src/lib/validators.js
// for instant feedback, but these are the authoritative ones.
import { z } from 'zod';
import { AppError } from './errorHandler.js';

export const DOMAINS = [
  'AI/ML', 'Web', 'Mobile', 'IoT', 'Cybersecurity', 'Data Science',
  'Blockchain', 'Game Dev', 'Healthcare', 'Education', 'Other',
];

// Strip control characters and trim. Multi-line fields keep their newlines.
export function cleanText(value, multiline = false) {
  if (typeof value !== 'string') return '';
  let v = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  v = multiline ? v.replace(/\r\n?/g, '\n') : v.replace(/[\r\n\t]+/g, ' ');
  return v.trim();
}

const text = (label, min, max, multiline = false) =>
  z.preprocess(
    (v) => cleanText(v, multiline),
    z.string()
      .min(1, `${label} is required.`)
      .min(min, `${label} must be at least ${min} characters.`)
      .max(max, `${label} must be at most ${max} characters.`),
  );

export const signupSchema = z.object({
  name: text('Name', 2, 60),
  email: z.preprocess(
    (v) => cleanText(v).toLowerCase(),
    z.string().min(1, 'Email is required.').max(254, 'Email is too long.').email('Enter a valid email address.'),
  ),
  password: z.string({ message: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be at most 72 characters.')
    .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), 'Use at least one letter and one number.'),
});

export const loginSchema = z.object({
  email: z.preprocess((v) => cleanText(v).toLowerCase(), z.string().min(1, 'Email is required.').max(254)),
  password: z.string({ message: 'Password is required.' }).min(1, 'Password is required.').max(200),
});

export const debateInputSchema = z.object({
  title: text('Project title', 3, 100),
  problem: text('Problem', 30, 600, true),
  targetUsers: text('Target users', 3, 200),
  techStack: text('Planned technologies', 3, 200),
  domain: z.enum(DOMAINS, { message: 'Pick a domain from the list.' }),
  parentDebateId: z.string().uuid('Invalid parent debate.').optional().nullable(),
});

/** Express middleware: replaces req.body with the parsed, cleaned value or responds 400. */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (result.success) {
    req.body = result.data;
    return next();
  }
  const fields = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] ?? '_';
    if (!fields[key]) fields[key] = issue.message; // first message per field
  }
  return next(new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', { fields }));
};

export const isUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
