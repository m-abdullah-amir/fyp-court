// npm run check:providers
// Sends a tiny prompt to each provider and prints PASS/FAIL with a short reason.
// Tries the Gemini candidate model ids in order and tells you which ids to put in .env.
// Only the first 6 characters of each key are ever printed.
import { env } from '../src/config/env.js';
import { PROVIDERS, createClient, describeError, streamChat, completeChat } from '../src/services/providers.js';
import { countProviderCall } from '../src/services/usage.js';
import { pool } from '../src/db/pool.js';

const PROMPT = [{ role: 'user', content: 'Reply with the single word OK' }];
const JSON_PROMPT = [
  { role: 'system', content: 'You output only JSON.' },
  { role: 'user', content: 'Return this JSON object exactly: {"ok": true, "score": 7}' },
];

const CANDIDATES = {
  gemini: [...new Set([env.GEMINI_MODEL, 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'])],
  groq: [...new Set([env.GROQ_MODEL, 'openai/gpt-oss-20b'])],
  openrouter: [env.OPENROUTER_MODEL],
};

const mask = (k) => (k ? `${k.slice(0, 6)}…` : '(missing)');
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const red = (s) => `\x1b[31m${s}\x1b[0m`;
const dim = (s) => `\x1b[2m${s}\x1b[0m`;

async function count(provider) {
  try { await countProviderCall(provider); } catch { /* DB optional for this script */ }
}

async function tryStream(provider, model, authMode) {
  const client = createClient(provider, { authMode });
  const started = Date.now();
  let text = '';
  await count(provider);
  for await (const t of streamChat(provider, { messages: PROMPT, maxTokens: 400, temperature: 0, client, model })) text += t;
  return { text: text.trim(), ms: Date.now() - started };
}

async function tryJson(provider, model, authMode) {
  const client = createClient(provider, { authMode });
  await count(provider);
  const raw = await completeChat(provider, { messages: JSON_PROMPT, maxTokens: 400, temperature: 0, json: true, client, model });
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  JSON.parse(raw.slice(start, end + 1));
  return true;
}

const recommendations = {};
let passed = 0;

for (const provider of ['gemini', 'groq', 'openrouter']) {
  const p = PROVIDERS[provider];
  console.log(`\n${p.label}  key ${mask(p.apiKey)}`);
  if (!p.apiKey) {
    console.log(`  ${red('FAIL')} no API key in .env`);
    continue;
  }

  const authModes = provider === 'gemini' ? [env.GEMINI_AUTH_MODE, env.GEMINI_AUTH_MODE === 'bearer' ? 'header' : 'bearer'] : ['bearer'];
  let ok = null;

  outer: for (const model of CANDIDATES[provider]) {
    for (const authMode of authModes) {
      try {
        const { text, ms } = await tryStream(provider, model, authMode);
        if (!text) {
          console.log(`  ${red('FAIL')} ${model}${provider === 'gemini' ? ` [${authMode}]` : ''}: empty answer`);
          continue;
        }
        console.log(`  ${green('PASS')} ${model}${provider === 'gemini' ? ` [auth: ${authMode}]` : ''} ${dim(`${ms} ms, replied "${text.slice(0, 30)}"`)}`);
        ok = { model, authMode };
        break outer;
      } catch (err) {
        const { label } = describeError(err);
        console.log(`  ${red('FAIL')} ${model}${provider === 'gemini' ? ` [${authMode}]` : ''}: ${err.status ?? ''} ${label}`);
        // Only an auth failure is worth retrying with the other Gemini auth mode.
        if (!(provider === 'gemini' && (err.status === 401 || err.status === 403))) break;
      }
    }
  }

  if (!ok) continue;
  passed += 1;
  recommendations[provider] = ok;

  if (p.jsonMode) {
    try {
      await tryJson(provider, ok.model, ok.authMode);
      console.log(`  ${green('PASS')} JSON mode (judge)`);
    } catch (err) {
      console.log(`  ${red('WARN')} JSON mode failed (${err.status ?? ''} ${describeError(err).label}); judge will fall back to plain text parsing`);
    }
  }
}

console.log('\nRecommended .env values:');
if (recommendations.gemini) {
  console.log(`  GEMINI_MODEL=${recommendations.gemini.model}`);
  console.log(`  GEMINI_AUTH_MODE=${recommendations.gemini.authMode}`);
}
if (recommendations.groq) console.log(`  GROQ_MODEL=${recommendations.groq.model}`);
if (recommendations.openrouter) console.log(`  OPENROUTER_MODEL=${recommendations.openrouter.model}`);
console.log(`\n${passed}/3 providers passed.${passed >= 2 ? '' : ' At least two are needed for a reliable debate.'}\n`);

await pool.end();
