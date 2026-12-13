import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { createTextBuffers, launchDebate } from '../lib/debateSession.js';

/*
 * The network side of a debate: everything the server sends, as fast as it sends it.
 * It does no pacing; the Debate Room plays this feed at reading speed (useDebatePlayer).
 *
 *   idle -> connecting -> streaming -> done
 *                     \-> error (before or during the stream; the saved part stays)
 *
 * Tokens go into per-message text buffers (no React re-render per token). React state holds
 * the facts the screen needs: who started, which provider answered, what finished, the verdict.
 */

const JUDGE_SEQ = 7; // the verdict is the 7th AI call; a judge fallback uses this seq

const initialFeed = {
  status: 'idle',
  debateId: null,
  idea: null,
  parent: null,
  messages: {}, // seq -> { seq, round, agentKey, provider, model, fallback, complete, evidence }
  judge: null, // { provider, model, fallback }
  verdict: null,
  error: null,
  startedAt: null,
  finishedAt: null,
};

function patchMessage(state, seq, patch) {
  const current = state.messages[seq];
  if (!current) return state;
  return { ...state, messages: { ...state.messages, [seq]: { ...current, ...patch } } };
}

function reducer(state, action) {
  const { data } = action;
  switch (action.type) {
    case 'connect':
      return { ...initialFeed, status: 'connecting', idea: action.idea, startedAt: action.at };
    case 'debate_created':
      return { ...state, status: 'streaming', debateId: data.debateId, parent: data.parent ?? null };
    case 'agent_start':
      return {
        ...state,
        messages: {
          ...state.messages,
          [data.seq]: { seq: data.seq, round: data.round, agentKey: data.agentKey, provider: data.provider, model: data.model, fallback: null, complete: false },
        },
      };
    case 'provider_fallback':
      if (data.seq === JUDGE_SEQ) return { ...state, judge: { ...state.judge, provider: data.to, fallback: data } };
      return patchMessage(state, data.seq, { provider: data.to, fallback: data });
    case 'agent_evidence':
      return patchMessage(state, data.seq, { evidence: data.evidence });
    case 'agent_reset':
      // A provider fallback restarts the answer, and its evidence with it.
      return patchMessage(state, data.seq, { evidence: null });
    case 'agent_message_complete':
      return patchMessage(state, data.seq, {
        complete: true,
        provider: data.provider,
        model: data.model,
        evidence: data.evidence ?? state.messages[data.seq]?.evidence ?? null,
      });
    case 'judge_start':
      return { ...state, judge: { provider: data.provider, model: data.model, fallback: null } };
    case 'verdict':
      return { ...state, verdict: data, parent: data.parent ?? state.parent };
    case 'done':
      return { ...state, status: 'done', finishedAt: action.at };
    case 'error':
      return { ...state, status: 'error', error: action.error, finishedAt: action.at };
    default:
      return state;
  }
}

export function useDebateFeed() {
  const [feed, dispatch] = useReducer(reducer, initialFeed);
  const [buffers] = useState(createTextBuffers);
  const controllerRef = useRef(null);
  const terminalRef = useRef(false); // received done or error
  const runRef = useRef(0); // ignores events from an older run after a retry

  const handleEvent = useCallback(
    (runId, type, data) => {
      if (runId !== runRef.current) return;
      if (type === 'agent_token') return buffers.append(data.seq, data.text);
      if (type === 'agent_reset') buffers.reset(data.seq);
      if (type === 'agent_message_complete') buffers.complete(data.seq, data.content);
      if (type === 'done' || type === 'error') {
        terminalRef.current = true;
        controllerRef.current = null;
      }
      if (type === 'error') {
        buffers.sealAll(); // a half-finished answer keeps what arrived
        dispatch({ type, error: data, at: Date.now() });
        return;
      }
      dispatch({ type, data, at: Date.now() });
    },
    [buffers],
  );

  const stop = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  /**
   * Starts a debate: { idea, parentDebateId, run }. `run` is a launchDebate() the New Debate page
   * already started behind the door animation; without one, a new request starts here.
   * Resolves when the stream ends.
   */
  const start = useCallback(
    async ({ idea, parentDebateId = null, run = null }) => {
      stop();
      buffers.clear();
      terminalRef.current = false;
      const runId = ++runRef.current;
      const launch = run ?? launchDebate({ idea, parentDebateId });
      controllerRef.current = { abort: launch.abort };
      dispatch({ type: 'connect', idea, at: Date.now() });
      launch.subscribe((type, data) => handleEvent(runId, type, data));

      try {
        await launch.done;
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
    [buffers, handleEvent, stop],
  );

  /** Stops the debate (the server sees the closed connection and marks it interrupted). */
  const cancel = useCallback(() => {
    if (!controllerRef.current) return;
    runRef.current += 1; // ignore anything still in flight
    stop();
    terminalRef.current = true;
    buffers.sealAll();
    dispatch({
      type: 'error',
      at: Date.now(),
      error: { code: 'CANCELLED', message: 'You stopped the debate. It is saved in your history as interrupted.', retryable: true },
    });
  }, [buffers, stop]);

  // Leaving the page aborts the stream.
  useEffect(() => () => stop(), [stop]);

  return { feed, buffers, start, cancel };
}
