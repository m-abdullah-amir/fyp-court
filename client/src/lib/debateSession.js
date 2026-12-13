// Hands the submitted idea from the New Debate form (or the re-run modal) to the Debate Room.
// It lives in memory on purpose: a page refresh clears it, so a refreshed Debate Room shows a
// clean "this debate was interrupted" state instead of silently starting a second debate.
import { API_URL, ApiError, tokenStore } from './api.js';
import { streamDebate } from './sse.js';

let pending = null;

export const pendingDebate = {
  /** { idea, parentDebateId?, parentScore?, run? } (run: a launchDebate() already under way) */
  set(value) {
    pending = value;
  },
  peek() {
    return pending;
  },
  take() {
    const value = pending;
    pending = null;
    return value;
  },
};

/** Per-message text buffers for the live debate. Tokens go here, not into React state, so a
 *  token only re-renders the one bubble that is typing it. */
export function createTextBuffers() {
  const map = new Map();
  const get = (seq) => {
    let b = map.get(seq);
    if (!b) {
      b = { text: '', complete: false, version: 0 };
      map.set(seq, b);
    }
    return b;
  };
  return {
    get,
    append(seq, text) {
      get(seq).text += text;
    },
    /** A provider fallback restarted this answer: wipe it (the bubble clears too). */
    reset(seq) {
      const b = get(seq);
      b.text = '';
      b.complete = false;
      b.version += 1;
    },
    /** The final text from the server (trimmed, labels stripped). */
    complete(seq, content) {
      const b = get(seq);
      b.text = content;
      b.complete = true;
    },
    /** The stream stopped mid-answer: reveal what we have and stop. */
    seal(seq) {
      get(seq).complete = true;
    },
    sealAll() {
      map.forEach((b) => {
        b.complete = true;
      });
    },
    clear() {
      map.clear();
    },
  };
}

/**
 * Starts a debate request now and keeps its events until someone listens. The New Debate page
 * calls this on "Start the debate" so the request runs behind the door animation; the Debate Room
 * then subscribes and receives every event from the first one (nothing is lost in between).
 *
 *   ready      resolves with debate_created; rejects on an error before the stream starts
 *              (400 / 401 / 409 / 429, network)
 *   done       resolves when the stream ends; rejects like fetch (AbortError, network)
 *   subscribe  replays buffered events to the listener, then forwards new ones
 *   abort      closes the connection (the server marks the debate interrupted)
 */
export function launchDebate({ idea, parentDebateId = null }) {
  const controller = new AbortController();
  const queue = [];
  let listener = null;
  let settled = false;
  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  ready.catch(() => {});

  const settle = (ok, value) => {
    if (settled) return;
    settled = true;
    if (ok) resolveReady(value);
    else rejectReady(value);
  };

  const emit = (type, data) => {
    if (type === 'debate_created') settle(true, data);
    else if (type === 'error') settle(false, new ApiError({ ...data, code: data.code ?? 'AI_ERROR' }));
    if (listener) listener(type, data);
    else queue.push([type, data]);
  };

  const done = streamDebate(`${API_URL}/api/debates`, tokenStore.get(), { ...idea, parentDebateId }, emit, controller.signal)
    .then(() => {
      settle(false, new ApiError({ code: 'CONNECTION_LOST', message: 'We lost the connection to the panel. Please try again.', retryable: true }));
    })
    .catch((err) => {
      settle(false, err);
      throw err;
    });
  done.catch(() => {});

  return {
    ready,
    done,
    abort: () => controller.abort(),
    subscribe(fn) {
      listener = fn;
      queue.splice(0).forEach(([type, data]) => fn(type, data));
      return () => {
        if (listener === fn) listener = null;
      };
    },
  };
}
