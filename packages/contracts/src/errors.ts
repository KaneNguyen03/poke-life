import { z } from 'zod';
import { orderTotalsSchema } from './orders.js';

/**
 * The closed list of error codes the API returns (design §6.1). Each later PR adds the codes of its
 * own routes here; the web switches on `code`, never on `title` or `detail`.
 */
export const ERROR_CODES = [
  'BAD_REQUEST',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'REFRESH_REUSED',
  'SANDBOX_EXPIRED',
  'FORBIDDEN',
  'SLOT_ROLE_MISMATCH',
  'REGISTRATION_DISABLED',
  'DEMO_READ_ONLY',
  'NOT_FOUND',
  'EMAIL_TAKEN',
  'SLUG_TAKEN',
  'REFRESH_RACE',
  'ORDER_INVALID_TRANSITION',
  'ORDER_CONFLICT',
  'CART_STALE',
  'INGREDIENT_UNAVAILABLE',
  'PRODUCT_UNAVAILABLE',
  'IDEMPOTENCY_KEY_REUSED',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'INTERNAL',
  'UNAVAILABLE',
  'DEMO_FULL',
] as const;

export const errorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/** HTTP status and short, stable title of each code. */
export const ERRORS = {
  BAD_REQUEST: { status: 400, title: 'Bad request' },
  VALIDATION_FAILED: { status: 400, title: 'Validation failed' },
  UNAUTHENTICATED: { status: 401, title: 'Authentication required' },
  INVALID_CREDENTIALS: { status: 401, title: 'Wrong email or password' },
  REFRESH_REUSED: { status: 401, title: 'Refresh token reused' },
  SANDBOX_EXPIRED: { status: 401, title: 'Demo sandbox expired' },
  FORBIDDEN: { status: 403, title: 'Forbidden' },
  SLOT_ROLE_MISMATCH: { status: 403, title: 'Wrong session slot for this account' },
  REGISTRATION_DISABLED: { status: 403, title: 'Registration is off' },
  DEMO_READ_ONLY: { status: 403, title: 'Read-only in the demo' },
  NOT_FOUND: { status: 404, title: 'Not found' },
  EMAIL_TAKEN: { status: 409, title: 'Email already registered' },
  SLUG_TAKEN: { status: 409, title: 'Slug already in use' },
  REFRESH_RACE: { status: 409, title: 'Refresh already in progress' },
  ORDER_INVALID_TRANSITION: { status: 409, title: 'This order cannot move to that status' },
  ORDER_CONFLICT: { status: 409, title: 'The order changed meanwhile' },
  CART_STALE: { status: 409, title: 'Prices changed' },
  INGREDIENT_UNAVAILABLE: { status: 409, title: 'An ingredient is unavailable' },
  PRODUCT_UNAVAILABLE: { status: 409, title: 'A product is unavailable' },
  IDEMPOTENCY_KEY_REUSED: { status: 422, title: 'Idempotency key reused with another request' },
  PAYLOAD_TOO_LARGE: { status: 413, title: 'Payload too large' },
  RATE_LIMITED: { status: 429, title: 'Too many requests' },
  INTERNAL: { status: 500, title: 'Internal error' },
  UNAVAILABLE: { status: 503, title: 'Service unavailable' },
  DEMO_FULL: { status: 503, title: 'The demo is full' },
} as const satisfies Record<ErrorCode, { status: number; title: string }>;

/** The problem `type` URI of a code, for example `urn:poke-life:problem:not-found`. */
export function problemType(code: ErrorCode): string {
  return `urn:poke-life:problem:${code.toLowerCase().replaceAll('_', '-')}`;
}

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

/** RFC 9457 problem details, the body of every error response. */
export const problemSchema = z.strictObject({
  type: z.string(),
  title: z.string(),
  status: z.int().min(400).max(599),
  code: errorCodeSchema,
  detail: z.string(),
  errors: z.array(z.strictObject({ path: z.string(), code: z.string() })).optional(),
  /** With `CART_STALE`: the totals the server computed (an RFC 9457 extension member). */
  totals: orderTotalsSchema.optional(),
  traceId: z.string(),
});

export type Problem = z.infer<typeof problemSchema>;
