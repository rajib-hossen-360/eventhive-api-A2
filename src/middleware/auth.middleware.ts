import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { JwtUserPayload, UserRole } from '../types/express';
import { AppError } from '../utils/AppError';

const extractToken = (authHeader: string | undefined): string => {
  if (!authHeader) {
    throw new AppError(401, 'Unauthorized: Authentication token is required');
  }

  const trimmed = authHeader.trim();
  if (!trimmed) {
    throw new AppError(401, 'Unauthorized: Authentication token is required');
  }

  if (trimmed.toLowerCase().startsWith('bearer ')) {
    const token = trimmed.slice(7).trim();
    if (!token || token.includes(' ')) {
      throw new AppError(401, 'Unauthorized: Malformed authorization token');
    }
    return token;
  }

  if (trimmed.includes(' ')) {
    throw new AppError(401, 'Unauthorized: Malformed authorization header');
  }

  return trimmed;
};

const isValidJwtPayload = (payload: unknown): payload is JwtUserPayload => {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }

  const record = payload as Record<string, unknown>;
  return (
    typeof record.id === 'number' &&
    Number.isInteger(record.id) &&
    record.id > 0 &&
    (record.role === 'attendee' || record.role === 'organizer')
  );
};

/**
 * Verify JWT token from Authorization header (`Bearer <token>` or `<token>`) and attach `req.user`.
 */
export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const token = extractToken(req.headers.authorization);

  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Unauthorized: Invalid or expired token');
  }

  if (!isValidJwtPayload(decoded)) {
    throw new AppError(401, 'Unauthorized: Invalid token payload');
  }

  req.user = {
    id: decoded.id,
    role: decoded.role,
  };

  next();
};

/**
 * Restrict route access to specific user roles.
 */
export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError(401, 'Unauthorized: Authentication required');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(
        403,
        'Forbidden: You do not have permission to perform this action'
      );
    }

    next();
  };
};
