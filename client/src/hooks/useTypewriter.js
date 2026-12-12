import { useEffect, useRef, useState } from 'react';

const BASE_CPS = 55; // characters per second, comfortable reading speed
const CATCH_UP_AFTER = 120; // speed up proportionally once the backlog passes this
const DRAIN_MS = 400; // when the answer is complete, reveal the rest within ~400 ms

/**
 * Smoothly reveals a streaming message (Section 5.5). A requestAnimationFrame loop reveals
 * ~55 characters per second from the message's buffer, faster when the buffer runs ahead,
 * and drains the tail quickly once the server says the message is complete.
 *
 * `startAt` (ms timestamp) holds the reveal back so the "thinking" state shows long enough.
 * Calls `onStart` when the first character appears and `onDone(text)` when everything is shown.
 */
export function useTypewriter(buffers, seq, { active, startAt = 0, onStart, onDone }) {
  const [text, setText] = useState('');
  const callbacks = useRef({ onStart, onDone });
  callbacks.current = { onStart, onDone };

  useEffect(() => {
    if (!active) return undefined;
    let frame = 0;
    let last = performance.now();
    let shown = 0; // characters revealed (float for smooth sub-frame progress)
    let version = buffers.get(seq).version;
    let started = false;
    let drainRate = 0;

    const tick = (now) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const b = buffers.get(seq);

      if (b.version !== version) {
        // A fallback restarted the answer: clear the bubble and start again.
        version = b.version;
        shown = 0;
        drainRate = 0;
        setText('');
      }

      if (Date.now() >= startAt) {
        const backlog = b.text.length - shown;
        if (backlog > 0) {
          if (!started) {
            started = true;
            callbacks.current.onStart?.();
          }
          let cps = BASE_CPS * Math.max(1, backlog / CATCH_UP_AFTER);
          if (b.complete && backlog <= CATCH_UP_AFTER) {
            // Fix the drain speed once so the tail ends in ~400 ms instead of slowing to a crawl.
            drainRate ||= Math.max(cps, backlog / (DRAIN_MS / 1000));
            cps = drainRate;
          }
          shown = Math.min(b.text.length, shown + cps * dt);
          setText(b.text.slice(0, Math.floor(shown)));
        } else if (b.complete) {
          setText(b.text);
          callbacks.current.onDone?.(b.text);
          return; // finished: stop the loop
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, buffers, seq, startAt]);

  return text;
}
