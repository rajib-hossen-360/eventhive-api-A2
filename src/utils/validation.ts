import { z } from 'zod';
import { AppError } from './AppError';

export const idParamSchema = z.object({
  id: z.string().regex(/^[1-9]\d*$/, 'ID must be a positive integer'),
});

/**
 * Parse a validated positive-integer route parameter.
 */
export const parseIdParam = (rawId: string | string[] | undefined): number => {
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
    throw new AppError(400, 'Invalid ID parameter');
  }
  return Number(rawId);
};
