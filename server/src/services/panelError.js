/** An expected, user-facing failure (e.g. every provider is busy). Its message is safe to show. */
export class PanelError extends Error {
  constructor(code, message, { retryable = true } = {}) {
    super(message);
    this.name = 'PanelError';
    this.code = code;
    this.retryable = retryable;
  }
}
