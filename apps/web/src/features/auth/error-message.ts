import { ApiError } from '../../shared/api/api-error.js';
import type { MessageKey } from '../../shared/i18n/messages.js';

const KNOWN_ERRORS = {
  INVALID_CREDENTIALS: 'errors.INVALID_CREDENTIALS',
  SLOT_ROLE_MISMATCH: 'errors.SLOT_ROLE_MISMATCH',
  EMAIL_TAKEN: 'errors.EMAIL_TAKEN',
  REGISTRATION_DISABLED: 'errors.REGISTRATION_DISABLED',
  RATE_LIMITED: 'errors.RATE_LIMITED',
  VALIDATION_FAILED: 'errors.VALIDATION_FAILED',
  UNAUTHENTICATED: 'errors.UNAUTHENTICATED',
} as const satisfies Partial<Record<string, MessageKey>>;

export function errorMessageKey(error: unknown): MessageKey {
  if (error instanceof ApiError && error.code in KNOWN_ERRORS)
    return KNOWN_ERRORS[error.code as keyof typeof KNOWN_ERRORS];
  return 'errors.generic';
}
