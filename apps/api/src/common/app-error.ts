import { ERRORS, type ErrorCode, type OrderTotals } from '@poke-life/contracts';

export interface FieldError {
  path: string;
  code: string;
}

/**
 * The one error type services and guards throw. The problem filter turns it into
 * `application/problem+json` with the code's status (design §6.1).
 */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    readonly detail: string,
    readonly options: {
      errors?: FieldError[];
      headers?: Record<string, string>;
      totals?: OrderTotals;
    } = {},
  ) {
    super(`${code}: ${detail}`);
    this.name = 'AppError';
    this.status = ERRORS[code].status;
  }
}
