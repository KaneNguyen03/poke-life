import type { ServerResponse } from 'node:http';
import type { SessionResponse, Slot } from '@poke-life/contracts';

export interface SessionIssuer {
  issue(response: ServerResponse, slot: Slot, userId: string): Promise<SessionResponse>;
}

export const SESSION_ISSUER = Symbol('SESSION_ISSUER');
