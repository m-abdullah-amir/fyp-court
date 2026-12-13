// Tiny fetch wrapper for the REST API. Every error becomes an ApiError with the
// server's standard shape: { code, message, fields }. Raw error text is never shown.

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

const TOKEN_KEY = 'fyp.token';

export const tokenStore = {
  get: () => {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set: (token) => {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* private mode: session-only */ }
  },
  clear: () => {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
  },
};

export class ApiError extends Error {
  constructor({ status = 0, code = 'UNKNOWN', message = 'Something went wrong. Please try again.', fields, resetsAt, retryable } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.resetsAt = resetsAt;
    this.retryable = retryable;
  }
}

export const NETWORK_ERROR_MESSAGE = "Can't reach the server. Check your connection and try again.";

/** Convert a non-OK Response into an ApiError (works even if the body is not JSON). */
export async function toApiError(res) {
  let payload = null;
  try { payload = await res.json(); } catch { /* not JSON */ }
  const e = payload?.error ?? {};
  return new ApiError({
    status: res.status,
    code: e.code ?? `HTTP_${res.status}`,
    message: e.message ?? (res.status >= 500 ? 'The server had a problem. Please try again.' : 'Request failed.'),
    fields: e.fields,
    resetsAt: e.resetsAt,
    retryable: e.retryable,
  });
}

/** Signal the AuthContext that the stored token is no longer valid. */
export function notifyAuthExpired() {
  window.dispatchEvent(new CustomEvent('auth:expired'));
}

export async function api(path, { method = 'GET', body, signal, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError({ code: 'NETWORK_ERROR', message: NETWORK_ERROR_MESSAGE });
  }

  if (res.status === 204) return null;
  if (!res.ok) {
    const error = await toApiError(res);
    if (res.status === 401 && auth && token) notifyAuthExpired();
    throw error;
  }
  return res.json();
}

/**
 * Sends the student's project PDF as the raw request body. Resolves with what the panel will
 * read: { name, pages, readPages, chars, brief, summarized }.
 */
export async function uploadDocument(file, { signal } = {}) {
  const token = tokenStore.get();
  let res;
  try {
    res = await fetch(`${API_URL}/api/documents?name=${encodeURIComponent(file.name)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: file,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError({ code: 'NETWORK_ERROR', message: NETWORK_ERROR_MESSAGE });
  }
  if (!res.ok) {
    const error = await toApiError(res);
    if (res.status === 401 && token) notifyAuthExpired();
    throw error;
  }
  return res.json();
}
