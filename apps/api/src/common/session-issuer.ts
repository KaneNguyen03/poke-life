import type { ServerResponse } from 'node:http';
import type { SessionResponse, Slot } from '@poke-life/contracts';

/**
 * Starts a session for a user the caller has already chosen: creates a refresh-token family, sets
 * the slot's cookie on the response, and returns the session body with an access token that carries
 * the user's `sbx`. The auth module provides it (`SESSION_ISSUER`), so a module that may not import
 * `auth` (design §6.6) can still sign a user in without writing refresh tokens itself.
 *
 * It refuses a user whose role the slot does not accept (`SLOT_ROLE_MISMATCH`) and a user whose
 * sandbox has expired (`SANDBOX_EXPIRED`).
 */
export interface SessionIssuer {
  issue(response: ServerResponse, slot: Slot, userId: string): Promise<SessionResponse>;
}

/** Injection token of the `SessionIssuer`. */
export const SESSION_ISSUER = Symbol('SESSION_ISSUER');
