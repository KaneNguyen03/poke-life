import type { IncomingMessage, ServerResponse } from 'node:http';
import { SLOT_COOKIES, type Slot } from '@poke-life/contracts';

/** Refresh cookies are sent only to the auth routes (design §6.2). */
export const COOKIE_PATH = '/api/v1/auth';
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

/** The value of one cookie of the request, or undefined. */
export function readCookie(request: IncomingMessage, name: string): string | undefined {
  for (const pair of (request.headers.cookie ?? '').split(';')) {
    const index = pair.indexOf('=');
    if (index > 0 && pair.slice(0, index).trim() === name) return pair.slice(index + 1).trim();
  }
  return undefined;
}

/**
 * The one place a refresh cookie is written: `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth`.
 * Only the given slot's cookie is touched, so the other slot's session is never changed.
 */
export function setSlotCookie(response: ServerResponse, slot: Slot, token: string | null): void {
  const value = token ?? '';
  const maxAge = token === null ? 0 : REFRESH_TOKEN_TTL_SECONDS;
  response.appendHeader(
    'Set-Cookie',
    `${SLOT_COOKIES[slot]}=${value}; Path=${COOKIE_PATH}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`,
  );
}
