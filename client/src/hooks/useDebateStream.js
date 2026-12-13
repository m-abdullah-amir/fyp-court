import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { API_URL, tokenStore } from '../lib/api.js';
import { streamDebate } from '../lib/sse.js';
import { createTextBuffers } from '../lib/debateSession.js';

/*
 * The Debate Room state machine (Section 5.6).
 *   idle -> connecting -> debating -> deliberating -> verdict -> done
 *                                  \-> error (at any point; the partial transcript stays)
 *
 * Server events arrive as fast as the AI produces them, which can be much faster than a person
 * reads. So events go through a small queue that paces the *presentation*:
 *   - the next speaker starts only after the previous bubble has finished typing,
 *   - every speaker "thinks" for at least 600 ms,
 *   - Titan deliberates for at least 2.5 s before the verdict is revealed.
 * Tokens skip the queue and go straight into per-message text buffers (no React re-render);
 * only the bubble that is typing reads them (useTypewriter).
 */

export const THINK_MS = 600;
const JUDGE_SEQ = 7; // the verdict is the 7th call; a judge fallback uses this seq
const BETWEEN_SPEAKERS_MS = 350;
const MIN_DELIBERATION_MS = 2500;

const initialState = {
  status: 'idle',
  debateId: null,
  idea: null,
  parent: null,
  rounds: [], // [{ round, label }]
  round: 0,
  messages: [], // [{ seq, round, agentKey, provider, model, phase, startAt, content, fallback }]
  activeSeq: null,
  judge: null,
  verdict: null,
  error: null,
  startedAt: null,
  finishedAt: null,
};

function updateMessage(state, seq, patch) {
  return { ...state, messages: state.messages.map((m) => (m.seq === seq ? { ...m, ...patch } : m)) };
}

function reducer(state, action) {
  switch (action.type) {
    case 'connect':
      return { ...initialState, status: 'connecting', idea: action.idea, startedAt: action.at };
    case 'debate_created':
      return { ...state, status: 'debating', debateId: action.data.debateId, parent: action.data.parent ?? null };
    case 'round_start':
      return { ...state, round: action.data.round, rounds: [...state.rounds, action.data] };
    case 'agent_start': {
      const { seq, round, agentKey, provider, model } = action.data;
      const message = { seq, round, agentKey, provider, model, phase: 'thinking', startAt: action.at + THINK_MS, content: '', fallback: null };
      return { ...state, activeSeq: seq, messages: [...state.messages, message] };
    }
    case 'speaking':
      return updateMessage(state, action.seq, { phase: 'speaking' });
    case 'provider_fallback': {
      const { seq, from, to, reason } = action.data;
      if (seq === JUDGE_SEQ) return { ...state, judge: { provider: to, fallback: { from, to, reason } } };
      return updateMessage(state, seq, { fallback: { from, to, reason, at: action.at }, provider: to });
    }
    case 'agent_message_complete': {
      const { seq, provider, model } = action.data;
      return updateMessage(state, seq, { provider, model });
    }
    case 'reveal_done': {
      const next = updateMessage(state, action.seq, { phase: action.cut ? 'cut' : 'done', content: action.text });
      return { ...next, activeSeq: next.activeSeq === action.seq ? null : next.activeSeq };
    }
    case 'judge_start':
      return { ...state, status: 'deliberating', activeSeq: null, judge: action.data };
    case 'verdict':
      return { ...state, status: 'verdict', verdict: action.data, parent: action.data.parent ?? state.parent };
    case 'done':
      return { ...state, status: 'done', finishedAt: action.at };
    case 'error':
      return {
        ...state,
        status: 'error',
        activeSeq: null,
        error: action.error,
        finishedAt: action.at,
        messages: state.messages.map((m) => (m.phase === 'thinking' || m.phase === 'speaking' ? { ...m, phase: 'cut' } : m)),
      };
    default:
      return state;
  }
}

export function useDebateStream() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [buffers] = useState(createTextBuffers);

  const controllerRef = useRef(null);
  const queueRef = useRef([]);
  const timerRef = useRef(0);
  const revealingRef = useRef(new Set()); // seqs whose bubble is still typing
  const lastRevealAtRef = useRef(0);
  const deliberationAtRef = useRef(0);
  const terminalRef = useRef(false); // received done or error
  const erroredRef = useRef(false);
  const completedRef = useRef(new Set()); // seqs the server finished (vs. cut off by an error)
  const runRef = useRef(0); // ignores events from an older run after a retry

  // How long the next queued event must wait (Infinity = until a bubble finishes typing).
  const gateWait = useCallback((ev) => {
    const now = Date.now();
    switch (ev.type) {
      case 'agent_start':
      case 'judge_start':
        if (revealingRef.current.size) return Infinity;
        return Math.max(0, lastRevealAtRef.current + BETWEEN_SPEAKERS_MS - now);
      case 'round_start':
      case 'error':
        return revealingRef.current.size ? Infinity : 0;
      case 'verdict':
        return Math.max(0, deliberationAtRef.current + MIN_DELIBERATION_MS - now);
      default:
        return 0;
    }
  }, []);

  const pump = useCallback(() => {
    clearTimeout(timerRef.current);
    const queue = queueRef.current;
    while (queue.length) {
      const ev = queue[0];
      const wait = gateWait(ev);
      if (wait === Infinity) return; // resumed by onRevealDone
      if (wait > 0) {
        timerRef.current = setTimeout(pump, wait);
        return;
      }
      queue.shift();
      const at = Date.now();
      if (ev.type === 'agent_start') {
        revealingRef.current.add(ev.data.seq);
        if (erroredRef.current) buffers.seal(ev.data.seq); // never wait for text that won't come
      }
      if (ev.type === 'judge_start') deliberationAtRef.current = at;
      if (ev.type === 'error') dispatch({ type: 'error', error: ev.data, at });
      else dispatch({ type: ev.type, data: ev.data, at });
    }
  }, [buffers, gateWait]);

  const handleEvent = useCallback(
    (runId, type, data) => {
      if (runId !== runRef.current) return;
      // Text goes straight into the buffers, in arrival order.
      if (type === 'agent_token') return buffers.append(data.seq, data.text);
      if (type === 'agent_reset') return buffers.reset(data.seq);
      if (type === 'agent_message_complete') {
        buffers.complete(data.seq, data.content);
        completedRef.current.add(data.seq);
      }
      if (type === 'done' || type === 'error') terminalRef.current = true;
      if (type === 'error') {
        // Let any half-typed answer finish revealing what arrived, then show the error.
        erroredRef.current = true;
        buffers.sealAll();
      }
      queueRef.current.push({ type, data });
      pump();
    },
    [buffers, pump],
  );

  /** Called by a SpeechBubble when its typewriter has shown the whole message. */
  const onRevealDone = useCallback(
    (seq, text) => {
      if (!revealingRef.current.has(seq)) return;
      revealingRef.current.delete(seq);
      lastRevealAtRef.current = Date.now();
      dispatch({ type: 'reveal_done', seq, text, cut: !completedRef.current.has(seq) });
      pump();
    },
    [pump],
  );

  const onRevealStart = useCallback((seq) => dispatch({ type: 'speaking', seq }), []);

  const stopRun = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    clearTimeout(timerRef.current);
    queueRef.current = [];
    revealingRef.current.clear();
  }, []);

  /** Starts a debate: { idea, parentDebateId }. Resolves when the stream ends. */
  const start = useCallback(
    async ({ idea, parentDebateId = null }) => {
      stopRun();
      buffers.clear();
      terminalRef.current = false;
      erroredRef.current = false;
      completedRef.current.clear();
      lastRevealAtRef.current = 0;
      const runId = ++runRef.current;
      const controller = new AbortController();
      controllerRef.current = controller;
      dispatch({ type: 'connect', idea, at: Date.now() });

      try {
        await streamDebate(
          `${API_URL}/api/debates`,
          tokenStore.get(),
          { ...idea, parentDebateId },
          (type, data) => handleEvent(runId, type, data),
          controller.signal,
        );
        if (!terminalRef.current && runId === runRef.current) {
          handleEvent(runId, 'error', {
            code: 'CONNECTION_LOST',
            message: 'We lost the connection to the panel. This debate is saved as interrupted.',
            retryable: true,
          });
        }
      } catch (err) {
        if (err?.name === 'AbortError' || runId !== runRef.current) return;
        if (!terminalRef.current) {
          // Errors before the stream started (400/401/409/429, network) or a dropped connection.
          handleEvent(runId, 'error', {
            code: err.code ?? 'CONNECTION_LOST',
            status: err.status,
            message: err.message,
            resetsAt: err.resetsAt,
            retryable: err.retryable ?? err.status !== 400,
          });
        }
      }
    },
    [buffers, handleEvent, stopRun],
  );

  /** Stops the debate (the server sees the closed connection and marks it interrupted). */
  const cancel = useCallback(() => {
    if (!controllerRef.current) return;
    runRef.current += 1; // ignore anything still in flight
    stopRun();
    terminalRef.current = true;
    dispatch({
      type: 'error',
      at: Date.now(),
      error: { code: 'CANCELLED', message: 'You stopped the debate. It is saved in your history as interrupted.', retryable: true },
    });
  }, [stopRun]);

  // Leaving the page aborts the stream.
  useEffect(() => () => stopRun(), [stopRun]);

  return { state, buffers, start, cancel, onRevealStart, onRevealDone };
}
