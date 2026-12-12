// All three providers speak the OpenAI Chat Completions protocol, so one SDK (`openai`) serves them all.
// Only the baseURL, API key and model change.
import OpenAI from 'openai';
import { env } from '../config/env.js';

export const PROVIDERS = {
  gemini: {
    key: 'gemini',
    label: 'Gemini',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    apiKey: env.GEMINI_API_KEY,
    model: env.GEMINI_MODEL,
    cap: env.GEMINI_DAILY_CAP,
    jsonMode: true,
  },
  groq: {
    key: 'groq',
    label: 'Groq',
    baseURL: 'https://api.groq.com/openai/v1',
    apiKey: env.GROQ_API_KEY,
    model: env.GROQ_MODEL,
    cap: env.GROQ_DAILY_CAP,
    jsonMode: true,
    // gpt-oss is a reasoning model: keep its hidden "thinking" short so the answer fits in max_tokens.
    extra: env.GROQ_MODEL.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {},
  },
  openrouter: {
    key: 'openrouter',
    label: 'OpenRouter',
    baseURL: 'https://openrouter.ai/api/v1',
    apiKey: env.OPENROUTER_API_KEY,
    model: env.OPENROUTER_MODEL,
    cap: env.OPENROUTER_DAILY_CAP,
    jsonMode: false, // openrouter/free picks a random model; not all of them support JSON mode
    headers: { 'HTTP-Referer': env.CLIENT_ORIGINS[0] ?? 'http://localhost:5173', 'X-Title': 'FYP Debate Panel' },
    // Almost every free model on OpenRouter is a reasoning model. Left on, they spend the whole
    // token budget "thinking" and return an empty answer (tested). OpenRouter's unified
    // `reasoning` parameter turns that off, so the answer itself comes back.
    extra: { reasoning: { enabled: false } },
  },
};

export const providerLabel = (key) => PROVIDERS[key]?.label ?? key;
export const isConfigured = (key) => Boolean(PROVIDERS[key]?.apiKey);

const clients = {};

/** Builds a client. `overrides` lets scripts/check-providers.js try other models or auth modes. */
export function createClient(key, { authMode = env.GEMINI_AUTH_MODE } = {}) {
  const p = PROVIDERS[key];
  let headers = p.headers;
  let apiKey = p.apiKey;
  // The newer AI Studio keys ("AQ." prefix) normally work as a Bearer token. If not, the same key
  // can be sent as x-goog-api-key instead (GEMINI_AUTH_MODE=header); null removes the Bearer header.
  if (key === 'gemini' && authMode === 'header') {
    headers = { Authorization: null, 'x-goog-api-key': p.apiKey };
    apiKey = 'unused';
  }
  return new OpenAI({
    apiKey,
    baseURL: p.baseURL,
    defaultHeaders: headers,
    maxRetries: 0, // never auto-retry: retries burn free-tier quota
    timeout: 45_000, // per call
  });
}

export const getClient = (key) => (clients[key] ??= createClient(key));

/**
 * Streams one chat completion and yields only the visible answer text (delta.content).
 * Reasoning deltas are ignored, so hidden "thinking" never reaches the user.
 */
export async function* streamChat(key, { messages, maxTokens = 400, temperature = 0.8, signal, client, model }) {
  const p = PROVIDERS[key];
  const stream = await (client ?? getClient(key)).chat.completions.create(
    {
      model: model ?? p.model,
      messages,
      stream: true,
      temperature,
      max_tokens: maxTokens,
      ...(p.extra ?? {}),
    },
    { signal },
  );
  for await (const chunk of stream) {
    const text = chunk.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}

/** Non-streaming completion (used by the judge). Returns the answer text. */
export async function completeChat(key, { messages, maxTokens = 1400, temperature = 0.3, json = false, signal, client, model }) {
  const p = PROVIDERS[key];
  const res = await (client ?? getClient(key)).chat.completions.create(
    {
      model: model ?? p.model,
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(json && p.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      ...(p.extra ?? {}),
    },
    { signal },
  );
  return res.choices?.[0]?.message?.content ?? '';
}

/**
 * Turns any provider error into a short, safe reason. Raw provider messages are never shown to users
 * (they can contain request ids or hints about keys).
 */
export function describeError(err) {
  const status = err?.status;
  if (err?.name === 'AbortError' || err?.constructor?.name === 'APIUserAbortError') return { reason: 'aborted', label: 'request was cancelled' };
  if (err?.constructor?.name === 'APIConnectionTimeoutError' || /timed? ?out/i.test(err?.message ?? '')) return { reason: 'timeout', label: 'took too long' };
  if (status === 429) return { reason: 'rate_limited', label: 'busy (rate limited)' };
  // Gemini answers an invalid key with 400 "API key not valid" instead of 401.
  if (status === 401 || status === 403 || (status === 400 && /api[ _-]?key/i.test(err?.message ?? ''))) {
    return { reason: 'auth', label: 'rejected the API key' };
  }
  if (status === 404) return { reason: 'model_not_found', label: 'model not available' };
  if (status === 400) return { reason: 'bad_request', label: 'rejected the request' };
  if (status >= 500) return { reason: 'unavailable', label: 'temporarily unavailable' };
  if (err?.constructor?.name === 'APIConnectionError') return { reason: 'network', label: 'could not be reached' };
  return { reason: 'error', label: 'failed' };
}
