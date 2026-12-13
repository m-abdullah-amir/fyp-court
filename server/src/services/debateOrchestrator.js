// Runs one whole debate inside a single streaming request:
//   Round 1 (Valeria, Fox, Jude) -> Round 2 (Valeria, Fox, Jude) -> Titan's verdict.
// Every step is written to the client as an SSE event and every message is saved as it completes.
import { query } from '../db/pool.js';
import { env } from '../config/env.js';
import { ROUND_LABELS, TURNS } from '../prompts/agents.js';
import { MOCK_MODEL, MOCK_PROVIDER, mockAgentText, mockEvidence, mockStream, mockVerdict } from './mock.js';
import { saveVerdict } from './verdict.js';
import { buildRulings, exhibitsFrom } from './evidence.js';
import { PanelError } from './panelError.js';
import { aiEngine } from './aiEngine.js';

export { PanelError };

// ---- Engines: how a turn is spoken and how the verdict is produced -------------------------

/** Mock engine: canned text streamed word by word, canned verdict. No API calls, no usage counting. */
const mockEngine = {
  async speak({ turn, idea, send, signal }) {
    send('agent_start', { seq: turn.seq, round: turn.round, agentKey: turn.agentKey, provider: MOCK_PROVIDER, model: MOCK_MODEL });
    // Like a real panelist's tag line: the evidence arrives before the speech.
    const evidence = mockEvidence(idea, turn);
    send('agent_evidence', { seq: turn.seq, evidence });
    let content = '';
    for await (const piece of mockStream(mockAgentText(idea, turn.seq), signal)) {
      content += piece;
      send('agent_token', { seq: turn.seq, text: piece });
    }
    return { content: content.trim(), provider: MOCK_PROVIDER, model: MOCK_MODEL, evidence };
  },

  async judge({ idea, parentScore, send, signal }) {
    send('judge_start', { provider: MOCK_PROVIDER, model: MOCK_MODEL });
    const verdict = await mockVerdict(idea, { parentScore, signal });
    return { verdict, provider: MOCK_PROVIDER, model: MOCK_MODEL };
  },
};

const getEngine = () => (env.MOCK_AI ? mockEngine : aiEngine);

// ---- The debate ---------------------------------------------------------------------------

async function saveMessage(debateId, m) {
  await query(
    `INSERT INTO messages (debate_id, round, seq, agent_key, provider, model, content, evidence)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [debateId, m.round, m.seq, m.agentKey, m.provider, m.model, m.content, m.evidence ? JSON.stringify(m.evidence) : null],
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
        evidence: message.evidence,
      });
    }
  }

  signal.throwIfAborted();
  const exhibits = exhibitsFrom(transcript);
  const { verdict, provider, model } = await engine.judge({ idea, transcript, parentScore: parent?.totalScore ?? null, send, signal });
  signal.throwIfAborted();
  verdict.rulings = buildRulings(exhibits, verdict.rulings); // one per exhibit, whatever the model gave
  const payload = await saveVerdict(debateId, verdict, { provider, model });
  send('verdict', { ...payload, parent });
  send('done', { debateId, totalScore: payload.totalScore });
  return payload;
}
