// Best-effort brute-force protection for login/signup (per IP, in memory).
// On serverless each instance has its own memory, so this is a speed bump, not a wall.
import { rateLimit } from 'express-rate-limit';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts. Please wait a few minutes and try again.' },
    });
  },
});

// PDF uploads: each one can cost an AI call, so a student gets 12 an hour (per account).
export const documentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 12,
  keyGenerator: (req) => `user:${req.user.id}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: { code: 'TOO_MANY_UPLOADS', message: 'That is a lot of uploads in one hour. Please wait a little, or describe your project instead.' },
    });
  },
});
