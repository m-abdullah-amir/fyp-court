// Loads server/.env (locally) and validates every variable with zod.
// If something required is missing, the process stops with a clear message
// that names the variable (never its value).
import 'dotenv/config';
import { z } from 'zod';

const bool = z
  .string()
  .optional()
  .transform((v) => String(v).toLowerCase() === 'true');

const int = (fallback) => z.coerce.number().int().min(0).default(fallback);

const schema = z.object({
  PORT: int(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),

  DATABASE_URL: z.string({ message: 'DATABASE_URL is required (Supabase pooler URL).' }).min(1, 'DATABASE_URL is required.'),
  JWT_SECRET: z.string({ message: 'JWT_SECRET is required.' }).min(32, 'JWT_SECRET must be at least 32 characters.'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  GEMINI_API_KEY: z.string().default(''),
  GROQ_API_KEY: z.string().default(''),
  OPENROUTER_API_KEY: z.string().default(''),
  GEMINI_AUTH_MODE: z.enum(['bearer', 'header']).default('bearer'),

  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  OPENROUTER_MODEL: z.string().default('openrouter/free'),

  GEMINI_DAILY_CAP: int(18),
  GROQ_DAILY_CAP: int(900),
  OPENROUTER_DAILY_CAP: int(45),
  DAILY_DEBATE_LIMIT: int(5),

  MOCK_AI: bool,
});

// Treat empty strings ("FOO=") as "not set" so defaults apply.
const raw = Object.fromEntries(
  Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ''),
);

const parsed = schema.safeParse(raw);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`\n[env] Invalid server configuration:\n${lines.join('\n')}\n`);
  console.error('[env] Copy server/.env.example to server/.env and fill in the values.\n');
  throw new Error('Invalid environment configuration');
}

export const env = {
  ...parsed.data,
  IS_VERCEL: Boolean(process.env.VERCEL),
  CLIENT_ORIGINS: parsed.data.CLIENT_ORIGIN.split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean),
};
