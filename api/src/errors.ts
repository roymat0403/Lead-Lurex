import type { NextFunction, Request, Response } from 'express';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, 'BAD_REQUEST', message, details);

export const unauthorized = (message = 'You need to sign in to continue.') =>
  new ApiError(401, 'UNAUTHORIZED', message);

export const forbidden = (message: string, details?: unknown) =>
  new ApiError(403, 'FORBIDDEN', message, details);

export const notFound = (message = 'Not found.') => new ApiError(404, 'NOT_FOUND', message);

export const conflict = (message: string) => new ApiError(409, 'CONFLICT', message);

export const notConfigured = (message: string, details?: unknown) =>
  new ApiError(503, 'NOT_CONFIGURED', message, details);

export const tooMany = (message: string, details?: unknown) =>
  new ApiError(429, 'RATE_LIMITED', message, details);

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details ?? null },
    });
    return;
  }
  console.error('[api] unhandled error', error);
  res.status(500).json({
    error: { code: 'INTERNAL', message: 'Something went wrong on our side.', details: null },
  });
}
