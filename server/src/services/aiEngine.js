// Real AI engine: each turn runs on the agent's provider chain (Section 6.1) with the fallback
// and usage rules of Section 6.3.
//   - Before a call: skip providers with no key or whose daily cap is reached (atomic reservation).
//   - On 429, 5xx, timeout, network error, bad key or an answer under 20 characters:
//     emit provider_fallback + agent_reset and try the next provider. Never the same one twice.
//   - If every provider fails: PanelError, so the debate is marked failed (and not counted).
import { AGENTS, JUDGE, buildAgentMessages, stripLeadingLabel, stripSpeakerLabel } from '../prompts/agents.js';
import { buildJudgeMessages } from '../prompts/judge.js';
import { PROVIDERS, completeChat, describeError, isConfigured, streamChat } from './providers.js';
import { reserveProviderCall } from './usage.js';
import { parseVerdict } from './verdict.js';
import { evidenceFor, holdBackIndex, parseEvidence, splitLeadTag, splitTrailTag } from './evidence.js';
import { PanelError } from './panelError.js';

const CALL_TIMEOUT_MS = 45_000; // per provider call
const MIN_ANSWER_CHARS = 20;
const LABEL_WINDOW = 32; // hold back the first characters until a "Valeria:" style label can be stripped
export const BUSY_MESSAGE = 'The AI panel is very busy right now. Please try again in a minute.';

// Final clean-up of a finished answer: speaker label, markdown emphasis some models add anyway.
const tidy = (text) => stripSpeakerLabel(text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/[ \t]+\n/g, '\n'));

/** Finds the next provider in the chain that has a key and is under today's cap (reserves the call). */
async function nextProvider(chain, tried) {
  for (const key of chain) {
    if (tried.has(key)) continue;
    tried.add(key);
    if (!isConfigured(key)) continue;
    if (await reserveProviderCall(key)) return key;
  }
  return null;
}

/** One provider call, cancelled by the debate signal or after 45 s. */
function callSignal(debateSignal) {
  return AbortSignal.any([debateSignal, AbortSignal.timeout(CALL_TIMEOUT_MS)]);
}

function failureReason(err, debateSignal) {
  if (debateSignal.aborted) throw err; // the user left or the debate budget ran out: stop everything
  return describeError(err).reason;
}

// A sentence end followed by a space ("e.g." and "vs." do not count), plus a closing quote or bracket.
const SENTENCE_END = /(?<!\be\.g|\bi\.e|\bvs)[.!?]["')\]]?(?=\s)/g;

/**
 * Soft word limit. Some models ignore "maximum N words", so an answer that runs past the limit
 * ends at the first sentence end after it (at most one sentence over). With no sentence end in
 * sight we stop hard at 1.4x the limit. Returns the cut position, or -1 to keep streaming.
 */
function softLimitCut(text, maxWords) {
  const words = [...text.matchAll(/\S+/g)];
  if (words.length <= maxWords) return -1;
  SENTENCE_END.lastIndex = words[maxWords - 1].index; // a sentence that ends on the last allowed word counts
  const end = SENTENCE_END.exec(text);
  if (end) return end.index + end[0].length;
  const hardStop = Math.round(maxWords * 1.4);
  return words.length > hardStop ? words[hardStop].index : -1;
}

/** Text cut mid-sentence ends with an ellipsis instead of a dangling comma. */
const closeSentence = (text) => {
  const t = text.trimEnd();
  return /[.!?]["')\]]?$/.test(t) ? t : `${t.replace(/[\s,;:\u2013\u2014-]+$/, '')}\u2026`;
};

/**
 * Streams one agent answer: { content, tag }. Tokens are forwarded as they arrive, except:
 *   - the evidence tag line at the start ("[[EXHIBIT: ...]]"), held back until it closes and never
 *     shown; `onTag` gets it as soon as it is complete,
 *   - the first few characters, held back briefly so a leading "Valeria:" label can be removed,
 *   - anything from a "[" on, in case the model put its tag at the end instead.
 * `chat` is the provider stream (replaceable in checks).
 */
export async function streamAnswer(provider, messages, { seq, maxWords, send, signal, onTag, chat = streamChat }) {
  let raw = '';
  let sent = 0; // characters of the cleaned text already sent
  let lead = null; // { tag, start } once the start of the answer is known
  let labelChecked = false;

  for await (const piece of chat(provider, { messages, maxTokens: 400, temperature: 0.8, signal: callSignal(signal) })) {
    raw += piece;
    if (!lead) {
      const found = splitLeadTag(raw);
      if (found.pending) continue;
      lead = found;
      if (lead.tag) onTag?.(lead.tag);
    }
    const body = raw.slice(lead.start).replace(/^\s+/, ''); // the newline after a tag line
    if (!labelChecked) {
      if (body.length < LABEL_WINDOW && !/[.!?\n]/.test(body)) continue;
      labelChecked = true;
    }
    let clean = stripLeadingLabel(body);
    const hold = holdBackIndex(clean);
    if (hold >= 0) clean = clean.slice(0, Math.max(hold, sent));
    const cut = softLimitCut(clean, maxWords);
    if (cut >= 0) clean = clean.slice(0, Math.max(cut, sent)); // never take back text already shown
    // Forward only the new tail; the label is stripped once, so the start never changes after that.
    if (clean.length > sent) {
      send('agent_token', { seq, text: clean.slice(sent) });
      sent = clean.length;
    }
    // Leaving the loop closes the provider stream, so the rest of a long answer is never generated.
    if (cut >= 0) return { content: tidy(closeSentence(clean)), tag: lead.tag };
  }
  // The final text (sent in agent_message_complete) replaces the streamed one in the browser.
  lead ??= splitLeadTag(raw, { final: true });
  const end = splitTrailTag(stripLeadingLabel(raw.slice(lead.start)));
  return { content: tidy(end.text), tag: lead.tag ?? end.tag };
}

export const aiEngine = {
  async speak({ turn, idea, transcript, send, signal }) {
    const agent = AGENTS[turn.agentKey];
    const messages = buildAgentMessages(turn, idea, transcript);
    const tried = new Set();
    // The evidence goes to the browser as soon as the tag line is complete, before the speech.
    const onTag = (tag) => {
      const evidence = parseEvidence(turn, tag);
      if (evidence) send('agent_evidence', { seq: turn.seq, evidence });
    };

    let provider = await nextProvider(agent.chain, tried);
    if (!provider) throw new PanelError('ALL_PROVIDERS_FAILED', BUSY_MESSAGE);
    send('agent_start', { seq: turn.seq, round: turn.round, agentKey: turn.agentKey, provider, model: PROVIDERS[provider].model });

    for (;;) {
      let reason;
      try {
        const { content, tag } = await streamAnswer(provider, messages, { seq: turn.seq, maxWords: turn.maxWords, send, signal, onTag });
        if (content.length >= MIN_ANSWER_CHARS) {
          return { content, provider, model: PROVIDERS[provider].model, evidence: evidenceFor(turn, tag) };
        }
        reason = 'empty';
      } catch (err) {
        reason = failureReason(err, signal);
      }

      console.warn(`[ai] ${agent.name} seq ${turn.seq}: ${provider} failed (${reason})`);
      const next = await nextProvider(agent.chain, tried);
      if (!next) throw new PanelError('ALL_PROVIDERS_FAILED', BUSY_MESSAGE);
      send('provider_fallback', { seq: turn.seq, from: provider, to: next, reason });
      send('agent_reset', { seq: turn.seq });
      provider = next;
    }
  },

  async judge({ idea, transcript, send, signal }) {
    const tried = new Set();
    let provider = await nextProvider(JUDGE.chain, tried);
    if (!provider) throw new PanelError('ALL_PROVIDERS_FAILED', BUSY_MESSAGE);
    send('judge_start', { provider, model: PROVIDERS[provider].model });

    for (;;) {
      let reason;
      // Invalid JSON gets one retry on the same provider with "Return valid JSON only".
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (attempt === 1 && !(await reserveProviderCall(provider))) break;
        let raw;
        try {
          raw = await completeChat(provider, {
            messages: buildJudgeMessages(idea, transcript, { retry: attempt === 1 }),
            maxTokens: 1700, // the verdict plus a ruling on each exhibit
            temperature: 0.3,
            json: true,
            signal: callSignal(signal),
          });
        } catch (err) {
          // Groq answers 400 "json_validate_failed" when its JSON mode output was invalid.
          if (err?.status === 400 && /json/i.test(err?.message ?? '')) {
            reason = 'invalid_json';
            continue;
          }
          reason = failureReason(err, signal);
          console.warn(`[ai] Titan: ${provider} failed (${reason})`);
          break;
        }
        try {
          return { verdict: parseVerdict(raw), provider, model: PROVIDERS[provider].model };
        } catch (err) {
          reason = 'invalid_json';
          console.warn(`[ai] Titan: ${provider} returned an unusable verdict (${err.message}), attempt ${attempt + 1}`);
        }
      }

      const next = await nextProvider(JUDGE.chain, tried);
      if (!next) throw new PanelError('ALL_PROVIDERS_FAILED', BUSY_MESSAGE);
      send('provider_fallback', { seq: 7, from: provider, to: next, reason });
      provider = next;
    }
  },
};
