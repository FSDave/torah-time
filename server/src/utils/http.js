/** An error carrying an HTTP status code, rendered by the error middleware. */
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
  static badRequest(msg = 'Bad request', details) { return new HttpError(400, msg, details); }
  static unauthorized(msg = 'Authentication required') { return new HttpError(401, msg); }
  static forbidden(msg = 'Forbidden') { return new HttpError(403, msg); }
  static notFound(msg = 'Not found') { return new HttpError(404, msg); }
  static conflict(msg = 'Conflict') { return new HttpError(409, msg); }
  static badGateway(msg = 'Upstream service failed') { return new HttpError(502, msg); }
}

/** Wraps an async route handler so rejected promises reach the error middleware. */
export const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
