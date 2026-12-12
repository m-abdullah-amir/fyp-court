import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getUserUsage } from '../services/usage.js';

const router = Router();

// GET /api/usage -> { usedToday, limit, resetsAt } (drives the "3 of 5 debates left today" chip)
router.get('/', requireAuth, async (req, res) => {
  res.json(await getUserUsage(req.user.id));
});

export default router;
