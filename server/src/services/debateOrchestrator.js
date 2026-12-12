// Runs one whole debate inside a single streaming request:
//   Round 1 (Nova, Rex, Atlas) -> Round 2 (Nova, Rex, Atlas) -> Sage's verdict.
// Every step is written to the client as an SSE event and every message is saved as it completes.
import { query } from '../db/pool.js';
import { env } from '../config/env.js';
import { ROUND_LABELS, TURNS } from '../prompts/agents.js';
import { MOCK_MODEL, MOCK_PROVIDER, mockAgentText, mockStream, mockVerdict } from './mock.js';
import { saveVerdict } from './verdict.js';

/** An expected, user-facing failure (e.g. every provider is busy). Safe to show its message. */
export class PanelError extends Error {
  constructor(code, message, { retryable = true } = {}) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

// ---- Engines: how a turn is spoken and how the verdict is produced -------------------------

/** Mock engine: canned text streamed word by word, canned verdict. No API calls, no usage counting. */
const mockEngine = {
  async speak({ turn, idea, send, signal }) {
    send('agent_start', { seq: turn.seq, round: turn.round, agentKey: turn.agentKey, provider: MOCK_PROVIDER, model: MOCK_MODEL });
    let content = '';
    for await (const piece of mockStream(mockAgentText(idea, turn.seq), signal)) {
      content += piece;
      send('agent_token', { seq: turn.seq, text: piece });
    }
    return { content: content.trim(), provider: MOCK_PROVIDER, model: MOCK_MODEL };
  },

  async judge({ idea, parentScore, send, signal }) {
    send('judge_start', { provider: MOCK_PROVIDER, model: MOCK_MODEL });
    const verdict = await mockVerdict(idea, { parentScore, signal });
    return { verdict, provider: MOCK_PROVIDER, model: MOCK_MODEL };
  },
};

function getEngine() {
  if (env.MOCK_AI) return mockEngine;
  // Real providers are wired in Stage 5 (services/aiEngine.js).
  throw new PanelError('NOT_READY', 'Real AI mode is not enabled yet. Set MOCK_AI=true.', { retryable: false });
}

// ---- The debate ---------------------------------------------------------------------------

async function saveMessage(debateId, m) {
  await query(
    `INSERT INTO messages (debate_id, round, seq, agent_key, provider, model, content)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [debateId, m.round, m.seq, m.agentKey, m.provider, m.model, m.content],
  );
}

/**
 * Runs the debate and emits events through `send`. Throws on failure; the route decides
 * what that means for the debate's status (interrupted / failed) and what the user sees.
 */
export async function runDebate({ debateId, idea, parent, send, signal }) {
  const engine = getEngine();
  const transcript = [];

  for (const round of [1, 2]) {
    send('round_start', { round, label: ROUND_LABELS[round] });
    for (const turn of TURNS.filter((t) => t.round === round)) {
      signal.throwIfAborted();
      const result = await engine.speak({ turn, idea, transcript, send, signal });
      const message = { seq: turn.seq, round: turn.round, agentKey: turn.agentKey, ...result };
      await saveMessage(debateId, message);
      transcript.push(message);
      send('agent_message_complete', {
        seq: message.seq,
        agentKey: message.agentKey,
        content: message.content,
        provider: message.provider,
        model: message.model,
      });
    }
  }

  signal.throwIfAborted();
  const { verdict, provider, model } = await engine.judge({ idea, transcript, parentScore: parent?.totalScore ?? null, send, signal });
  signal.throwIfAborted();
  const payload = await saveVerdict(debateId, verdict, { provider, model });
  send('verdict', { ...payload, parent });
  send('done', { debateId, totalScore: payload.totalScore });
  return payload;
}
