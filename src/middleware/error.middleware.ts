import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, ErrorDetail } from '../utils/AppError';

interface PgErrorLike {
  code?: string;
}

interface BodyParserSyntaxError extends SyntaxError {
  status?: number;
  type?: string;
}

const formatZodIssues = (error: ZodError): ErrorDetail[] => {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : 'body',
    message: issue.message,
  }));
};

/**
 * Handle requests to undefined API routes.
 */
export const notFoundHandler = (_req: Request, res: Response): Response => {
  return res.status(404).json({
    success: false,
    message: 'Route not found',
  });
};

/**
 * Centralized 4-parameter Express error-handling middleware.
 */
export const errorMiddleware = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: formatZodIssues(err),
    });
  }

  if (
    err instanceof SyntaxError &&
    (err as BodyParserSyntaxError).status === 400
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload',
    });
  }

  const pgCode =
    typeof err === 'object' && err !== null ? (err as PgErrorLike).code : undefined;

  if (pgCode === '23505') {
    return res.status(409).json({
      success: false,
      message: 'Resource already exists',
    });
  }

  if (pgCode === '22P02') {
    return res.status(400).json({
      success: false,
      message: 'Invalid input syntax',
    });
  }

  if (pgCode === '23503') {
    return res.status(400).json({
      success: false,
      message: 'Invalid reference to related resource',
    });
  }

  if (pgCode === '23514') {
    return res.status(400).json({
      success: false,
      message: 'Data violates database constraint',
    });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  return res.status(500).json({
    success: false,
    message: 'Internal Server Error',
  });
};
