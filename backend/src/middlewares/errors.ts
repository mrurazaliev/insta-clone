import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { isDatabaseDown } from './databaseDown.js';
import { logger } from './logger.js';

// Every error answer has this one shape.
const errors = {
  bad_request: [400, 'Invalid request'],
  login_required: [401, 'Login required'],
  wrong_credentials: [401, 'Wrong login or password'],
  forbidden: [403, 'Forbidden'],
  reply_awaited: [403, 'Wait for a reply first'],
  not_found: [404, 'Not found'],
  comment_not_found: [404, 'Comment not found'],
  busy: [409, 'One of the two is in a call'],
  call_over: [409, 'The call does not ring any more'],
  taken: [409, 'Already taken'],
  photos_missing: [409, 'Some photos are not waiting for a post'],
  attachment_gone: [409, 'It is no longer available'],
  files_missing: [409, 'Some files are not waiting for a story'],
  no_recipients: [409, 'Nobody to send it to'],
  link_expired: [410, 'The link does not work any more'],
  too_large: [413, 'Request body is too large'],
  photo_rejected: [422, 'Photo rejected'],
  video_rejected: [422, 'Video rejected'],
  voice_rejected: [422, 'Voice message rejected'],
  too_many_attempts: [429, 'Too many attempts'],
  too_many_accounts: [429, 'You can keep up to 5 accounts'],
  too_many_requests: [429, 'Too many requests'],
  server_error: [500, 'Internal server error'],
  mail_off: [503, 'Letters are not sent now'],
  service_unavailable: [503, 'Service unavailable'],
} as const;

export type ErrorCode = keyof typeof errors;
type Extra = Record<string, unknown>;

export function sendError(res: Response, code: ErrorCode, extra?: Extra) {
  const [status, message] = errors[code];
  res.status(status).json({ code, message, ...extra });
}

// an expected refusal, thrown from anywhere in a request
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly extra?: Extra,
  ) {
    super(code);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  sendError(res, 'not_found');
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ApiError) return sendError(res, err.code, err.extra);

  const status = Number(err?.status) || 500;

  if (status === 413) return sendError(res, 'too_large');
  if (status >= 400 && status < 500) return sendError(res, 'bad_request');

  // details stay in the log, never in the answer
  logger.error(err);
  if (isDatabaseDown(err)) return sendError(res, 'service_unavailable');
  sendError(res, 'server_error');
};
