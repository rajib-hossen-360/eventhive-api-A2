import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';

interface ValidationSchemas {
  body?: ZodSchema;
  params?: ZodSchema;
  query?: ZodSchema;
}

/**
 * Validate request body, path params, and/or query params using Zod schemas.
 * Errors are forwarded to the centralized error middleware as ZodError (400).
 */
export const validate = (schemas: ValidationSchemas) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (schemas.params) {
      schemas.params.parse(req.params);
    }

    if (schemas.query) {
      schemas.query.parse(req.query);
    }

    if (schemas.body) {
      req.body = schemas.body.parse(req.body ?? {});
    }

    next();
  };
};
