// Builds the Express app.
//  - On Vercel: `export default app` (Vercel runs it as one Function, streaming enabled).
//  - Locally:   app.listen(PORT) when not running on Vercel.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import healthRoutes from './routes/health.js';
import exampleRoutes from './routes/examples.js';
import usageRoutes from './routes/usage.js';
import debateRoutes from './routes/debates.js';
import documentRoutes from './routes/documents.js';
import { expireAllRunningDebates } from './services/debateStore.js';

const app = express();

app.set('trust proxy', 1); // behind Vercel's proxy: read the real client IP for rate limiting
app.disable('x-powered-by');

// Short request id for log lines (never log bodies, tokens or keys).
app.use((req, res, next) => {
  req.id = randomUUID().slice(0, 8);
  res.set('X-Request-Id', req.id);
  next();
});

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Strict CORS: only the origins listed in CLIENT_ORIGIN may call the API from a browser.
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.CLIENT_ORIGINS.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  }),
);

app.use(express.json({ limit: '32kb' })); // an idea plus its PDF brief (at most 4,000 characters)

app.get('/', (req, res) => res.json({ name: 'FYP Debate Panel API', health: '/api/health' }));
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/examples', exampleRoutes);
app.use('/api/usage', usageRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/debates', debateRoutes); // no compression anywhere: the POST route streams

app.use(notFound);
app.use(errorHandler);

export default app;

if (!env.IS_VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`[server] API listening on http://localhost:${env.PORT} (mock AI: ${env.MOCK_AI ? 'on' : 'off'})`);
  });
  // A local restart (node --watch) kills any debate in progress: don't leave it stuck as "running".
  expireAllRunningDebates()
    .then((n) => n && console.log(`[server] marked ${n} unfinished debate(s) as interrupted`))
    .catch(() => {});
}
