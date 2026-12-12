// Reads Server-Sent Events from a POST response.
// Why not EventSource? It cannot send an Authorization header or a POST body,
// so we call fetch() and parse the "event: x / data: y" frames ourselves.
import { ApiError, NETWORK_ERROR_MESSAGE, notifyAuthExpired, toApiError } from './api.js';

export async function streamDebate(url, token, body, onEvent, signal) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError({ code: 'NETWORK_ERROR', message: NETWORK_ERROR_MESSAGE, retryable: true });
  }

  // 400 / 401 / 409 / 429 arrive as normal JSON errors before the stream starts.
  if (!res.ok) {
    const error = await toApiError(res);
    if (res.status === 401) notifyAuthExpired();
    throw error;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

    let i;
    // One frame = text up to a blank line.
    while ((i = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, i);
      buffer = buffer.slice(i + 2);
      if (!frame || frame.startsWith(':')) continue; // heartbeat comment
      const event = /^event: ?(.+)$/m.exec(frame)?.[1];
      const data = frame
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.replace(/^data: ?/, ''))
        .join('\n');
      if (!event || !data) continue;
      let parsed;
      try { parsed = JSON.parse(data); } catch { continue; }
      onEvent(event, parsed);
    }
  }
}
