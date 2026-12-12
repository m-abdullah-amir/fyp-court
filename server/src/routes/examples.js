import { Router } from 'express';
import { EXAMPLES } from '../data/examples.js';

const router = Router();

// GET /api/examples -> { items: [...5 example ideas...] } (public, cacheable)
router.get('/', (req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({ items: EXAMPLES });
});

export default router;
