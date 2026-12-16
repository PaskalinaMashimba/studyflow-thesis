import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed.',
      details: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'Uploaded file exceeds the maximum allowed size limit.' });
      return;
    }
    res.status(400).json({ error: `File upload error: ${err.message}` });
    return;
  }

  if (err instanceof Error) {
    const pgErr = err as Error & { code?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({ error: 'A record with this unique value already exists.' });
      return;
    }
    if (pgErr.code === '23503') {
      res.status(400).json({ error: 'Referenced resource does not exist.' });
      return;
    }
    if (err.message.includes('Only PDF')) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('[API Error]', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
    return;
  }

  res.status(500).json({ error: 'An unexpected server error occurred.' });
}
