// Hands the submitted idea from the New Debate form (or the re-run modal) to the Debate Room.
// It lives in memory on purpose: a page refresh clears it, so a refreshed Debate Room shows a
// clean "this debate was interrupted" state instead of silently starting a second debate.

let pending = null;

export const pendingDebate = {
  /** { idea, parentDebateId?, parentScore? } */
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
 *  token only re-renders the one bubble that is typing it (see useTypewriter). */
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
