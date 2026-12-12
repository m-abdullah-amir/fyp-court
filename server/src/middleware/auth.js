// JWT auth. Tokens are HS256 (algorithm pinned on verify) and carry only the user id.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

export function signToken(userId) {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES_IN });
}

/** Verifies "Authorization: Bearer <jwt>" and sets req.user = { id }. Loads nothing else. */
export function requireAuth(req, res, next) {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Please log in to continue.'));
  }
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = { id: payload.sub };
    return next();
  } catch {
    return next(new AppError(401, 'UNAUTHORIZED', 'Your session has expired. Please log in again.'));
  }
}
