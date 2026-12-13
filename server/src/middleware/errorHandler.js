// One error shape everywhere:
//   { "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "fields": { "title": "Too short" } } }
// Stack traces, SQL errors and keys never reach the client.

export class AppError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.extra = extra; // e.g. { fields } or { resetsAt }
  }
}

export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'That endpoint does not exist.'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status ?? err.statusCode ?? 500;
  let code = err.code;
  let message = err.message;
  let extra = err.extra ?? {};

  if (err.type === 'entity.parse.failed') {
    status = 400; code = 'INVALID_JSON'; message = 'The request body is not valid JSON.'; extra = {};
  } else if (err.type === 'entity.too.large') {
    status = 413; code = 'PAYLOAD_TOO_LARGE'; extra = {};
    message = req.originalUrl.startsWith('/api/documents')
      ? 'This PDF is over 4 MB. Export a smaller copy (without large images), or describe your project instead.'
      : 'The request body is too large.';
  } else if (!(err instanceof AppError)) {
    // Unknown error: log it (with the request id, without secrets) and hide the details.
    console.error(`[error] ${req.id} ${req.method} ${req.originalUrl}: ${err.code ?? ''} ${err.message}`);
    status = 500; code = 'INTERNAL_ERROR'; message = 'Something went wrong on our side. Please try again.'; extra = {};
  }

  if (res.headersSent) {
    // Streaming already started: the SSE route reports its own errors; just close.
    res.end();
    return;
  }
  res.status(status).json({ error: { code, message, ...extra } });
}
