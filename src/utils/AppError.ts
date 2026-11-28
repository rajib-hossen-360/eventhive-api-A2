export interface ErrorDetail {
  field: string;
  message: string;
}

/**
 * Custom operational error carrying an HTTP status code and optional field-level errors.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errors?: ErrorDetail[];

  constructor(statusCode: number, message: string, errors?: ErrorDetail[]) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}
