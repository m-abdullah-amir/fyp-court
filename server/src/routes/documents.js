// POST /api/documents: the student's project PDF, sent as the raw request body
// (Content-Type: application/pdf, file name in ?name=). Returns the brief the panel will read:
//   { name, pages, readPages, chars, brief, summarized }
// The file is read in memory and dropped; nothing is stored until a debate is started with it.
import express, { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { documentLimiter } from '../middleware/rateLimit.js';
import { MAX_PDF_BYTES, condense, readPdf, safeFileName } from '../services/documents.js';

const router = Router();

router.post(
  '/',
  requireAuth, // before the body is read: no upload is buffered for an unknown caller
  documentLimiter,
  express.raw({ type: ['application/pdf', 'application/octet-stream'], limit: MAX_PDF_BYTES }),
  async (req, res) => {
    const name = safeFileName(req.query.name);
    const doc = await readPdf(req.body);
    const { brief, summarized } = await condense(doc.text, name);
    res.json({ name, pages: doc.pages, readPages: doc.readPages, chars: doc.text.length, brief, summarized });
  },
);

export default router;
