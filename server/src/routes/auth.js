import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { loginSchema, signupSchema, validate } from '../middleware/validate.js';

const router = Router();

// A real bcrypt hash of a random string: comparing against it when the email does not exist
// makes "unknown email" and "wrong password" take the same time (no account probing).
const DUMMY_HASH = '$2b$10$UqBxx6mCV4QJQL8SKfhMb.4rGVd/JQzAcaX88HvClWRIKKW/TRw1m';

router.post('/signup', authLimiter, validate(signupSchema), async (req, res) => {
  const { name, email, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, passwordHash],
    );
    const user = rows[0];
    res.status(201).json({ token: signToken(user.id), user });
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', {
        fields: { email: 'This email is already registered. Try logging in instead.' },
      });
    }
    throw err;
  }
});

router.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await query('SELECT id, name, email, password_hash FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }
  res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT id, name, email FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new AppError(401, 'UNAUTHORIZED', 'Your account no longer exists. Please sign up again.');
  res.json({ user: rows[0] });
});

export default router;
