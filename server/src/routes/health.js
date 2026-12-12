import { Router } from 'express';
import { query } from '../db/pool.js';
import { env } from '../config/env.js';

const router = Router();

// GET /api/health -> { ok, db, mock }. Checks the database with SELECT 1. Never reveals keys.
router.get('/', async (req, res) => {
  let db = false;
  try {
    await query('SELECT 1');
    db = true;
  } catch (err) {
    console.error(`[health] database check failed: ${err.code ?? err.message}`);
  }
  res.status(db ? 200 : 503).json({ ok: db, db, mock: env.MOCK_AI });
});

export default router;
