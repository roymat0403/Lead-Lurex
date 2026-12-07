import type { NextFunction, Request, Response } from 'express';
import { tooMany } from './errors.js';

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Small in-process fixed-window limiter. Good enough for a single API instance;
 * swap for a shared store (Redis) when the API is scaled horizontally.
 */
export function rateLimit(options: {
  key: (req: Request) => string;
  limit: number;
  windowMs: number;
  message: string;
}) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = options.key(req);
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }
    if (bucket.count >= options.limit) {
      next(
        tooMany(options.message, {
          retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
        }),
      );
      return;
    }
    bucket.count += 1;
    next();
  };
}

export const ipKey = (req: Request) => req.ip ?? 'unknown';
