// Server-Sent Events over a normal POST response (Section 5.2).
// The browser reads these frames with fetch() + a stream reader (client/src/lib/sse.js).

const HEARTBEAT_MS = 15_000;

/**
 * Switches `res` into an event stream. Returns `send(event, data)` and `close()`.
 * `close()` stops the heartbeat and ends the response; it is safe to call twice.
 */
export function openEventStream(res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // tell proxies not to buffer the stream
  res.flushHeaders();

  const isOpen = () => !res.writableEnded && !res.destroyed;

  const send = (event, data) => {
    if (isOpen()) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  // A comment line every 15 s keeps proxies and load balancers from closing an idle stream.
  const heartbeat = setInterval(() => {
    if (isOpen()) res.write(':\n\n');
  }, HEARTBEAT_MS);

  const close = () => {
    clearInterval(heartbeat);
    if (isOpen()) res.end();
  };

  return { send, close, isOpen };
}
