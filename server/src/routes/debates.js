import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { debateInputSchema, isUuid, validate } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { PUBLIC_AGENTS } from '../prompts/agents.js';
import { openEventStream } from '../services/sse.js';
import { PanelError, runDebate } from '../services/debateOrchestrator.js';
import { getUserUsage } from '../services/usage.js';
import {
  deleteDebate,
  expireStaleDebates,
  findOwnDebateScore,
  getDebate,
  insertDebate,
  listDebates,
  setDebateStatus,
} from '../services/debateStore.js';

const router = Router();
router.use(requireAuth);

const DEBATE_BUDGET_MS = 150_000; // hard server-side budget for one whole debate
const BUSY_MESSAGE = 'The AI panel is very busy right now. Please try again in a minute.';

// ---- POST /api/debates : run a debate and stream it as Server-Sent Events -------------------

router.post('/', validate(debateInputSchema), async (req, res) => {
  const userId = req.user.id;
  const { parentDebateId, ...idea } = req.body;

  // 1. Checks that can still fail with a normal JSON error (before the stream starts).
  await expireStaleDebates(userId);
  const parent = await findOwnDebateScore(userId, parentDebateId); // ignores ids that aren't the user's

  if (!env.MOCK_AI) {
    // Mock debates use no AI quota, so the daily limit only applies to real ones.
    const usage = await getUserUsage(userId);
    if (usage.usedToday >= usage.limit) {
      throw new AppError(429, 'DAILY_LIMIT', `You have used today's ${usage.limit} debates.`, { resetsAt: usage.resetsAt });
    }
  }

  let debateId;
  try {
    debateId = await insertDebate(userId, idea, parent?.id ?? null);
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError(409, 'DEBATE_RUNNING', 'You already have a debate running. Let it finish or cancel it first.');
    }
    throw err;
  }

  // 2. Switch to streaming. From here on, failures are reported as an `error` event.
  const stream = openEventStream(res);
  const clientGone = new AbortController();
  // `res` emits 'close' when the connection ends; if we didn't end it ourselves, the user left.
  res.on('close', () => {
    if (!res.writableEnded) clientGone.abort(new Error('client closed the connection'));
  });
  const budget = AbortSignal.timeout(DEBATE_BUDGET_MS);
  const signal = AbortSignal.any([clientGone.signal, budget]);

  try {
    stream.send('debate_created', { debateId, rounds: 2, agents: PUBLIC_AGENTS, parent });
    await runDebate({ debateId, idea, parent, send: stream.send, signal });
  } catch (err) {
    if (clientGone.signal.aborted) {
      await setDebateStatus(debateId, 'interrupted').catch(() => {});
    } else if (budget.aborted) {
      await setDebateStatus(debateId, 'failed').catch(() => {});
      stream.send('error', { code: 'DEBATE_TIMEOUT', message: 'The panel ran out of time on this one. Please try again.', retryable: true });
    } else if (err instanceof PanelError) {
      await setDebateStatus(debateId, 'failed').catch(() => {});
      stream.send('error', { code: err.code, message: err.message, retryable: err.retryable });
    } else {
      console.error(`[debate] ${req.id} failed:`, err?.code ?? err?.name, err?.message);
      await setDebateStatus(debateId, 'failed').catch(() => {});
      stream.send('error', { code: 'INTERNAL_ERROR', message: BUSY_MESSAGE, retryable: true });
    }
  } finally {
    stream.close();
  }
});

// ---- GET /api/debates : history list -----------------------------------------------------

const listQuery = z.object({
  q: z.string().trim().max(100).optional().default(''),
  status: z.enum(['all', 'completed', 'running', 'failed', 'interrupted']).optional().default('all'),
  sort: z.enum(['newest', 'score']).optional().default('newest'),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
  cursor: z.string().max(40).optional(),
});

// The cursor is an opaque base64 offset ("o:24"), so clients never build it themselves.
const encodeCursor = (offset) => Buffer.from(`o:${offset}`).toString('base64url');
function decodeCursor(cursor) {
  if (!cursor) return 0;
  const m = /^o:(\d{1,6})$/.exec(Buffer.from(cursor, 'base64url').toString());
  if (!m) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor.');
  return Number(m[1]);
}

router.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid list parameters.');
  const { q, status, sort, limit, cursor } = parsed.data;
  const offset = decodeCursor(cursor);

  await expireStaleDebates(req.user.id);
  const { items, hasMore } = await listDebates(req.user.id, { q, status, sort, limit, offset });
  res.json({ items, nextCursor: hasMore ? encodeCursor(offset + limit) : null });
});

// ---- GET /api/debates/:id : one debate with messages and verdict ----------------------------

router.get('/:id', async (req, res) => {
  if (!isUuid(req.params.id)) throw new AppError(404, 'NOT_FOUND', 'Debate not found.');
  const result = await getDebate(req.user.id, req.params.id);
  if (!result) throw new AppError(404, 'NOT_FOUND', 'Debate not found.');
  res.json(result);
});

// ---- DELETE /api/debates/:id ------------------------------------------------------------

router.delete('/:id', async (req, res) => {
  if (!isUuid(req.params.id)) throw new AppError(404, 'NOT_FOUND', 'Debate not found.');
  const outcome = await deleteDebate(req.user.id, req.params.id);
  if (outcome === 'not_found') throw new AppError(404, 'NOT_FOUND', 'Debate not found.');
  if (outcome === 'running') throw new AppError(409, 'DEBATE_RUNNING', 'This debate is still running.');
  res.status(204).end();
});

export default router;
