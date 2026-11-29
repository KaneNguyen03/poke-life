import type { ServerResponse } from 'node:http';
import { Inject, Injectable } from '@nestjs/common';
import type { SessionResponse, Slot } from '@poke-life/contracts';
import type { SessionIssuer } from '../../common/session-issuer.js';
import { AuthService } from './auth.service.js';
import { setSlotCookie } from './cookies.js';

/** The auth module's `SESSION_ISSUER`: a new refresh family, its slot cookie, and the session body. */
@Injectable()
export class SlotSessionIssuer implements SessionIssuer {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  async issue(response: ServerResponse, slot: Slot, userId: string): Promise<SessionResponse> {
    const session = await this.auth.issueFor(slot, userId);
    setSlotCookie(response, slot, session.refreshToken);
    return session.body;
  }
}
