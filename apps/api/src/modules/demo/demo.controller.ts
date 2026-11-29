import type { IncomingMessage, ServerResponse } from 'node:http';
import { Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { SandboxSessionResponse } from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { Policy } from '../../common/policy.js';
import { SESSION_ISSUER, type SessionIssuer } from '../../common/session-issuer.js';
import { AppConfig } from '../config/app-config.js';
import { CLIENT_IP_HEADER, normalizeIp, resolveClientKey } from '../http/client-ip.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { DemoService } from './demo.service.js';

/** "Try the demo" and "Open admin view" (design §6.4, §6.5). */
@Controller('demo/sandboxes')
export class DemoController {
  private readonly trustedProxies: ReadonlySet<string>;

  constructor(
    @Inject(DemoService) private readonly demo: DemoService,
    @Inject(SESSION_ISSUER) private readonly sessions: SessionIssuer,
    @Inject(AppConfig) config: AppConfig,
  ) {
    this.trustedProxies = new Set(config.env.TRUSTED_PROXY_IPS.map(normalizeIp));
  }

  /** A new sandbox; its customer is signed in to the customer slot. 5 per hour per client IP. */
  @Post()
  @Policy.public()
  @RateLimit('sandboxCreate')
  async create(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<SandboxSessionResponse> {
    const client = resolveClientKey(
      request.socket.remoteAddress,
      request.headers[CLIENT_IP_HEADER],
      this.trustedProxies,
    );
    const { sandbox, customerId } = await this.demo.createSandbox(client);
    const session = await this.sessions.issue(response, 'customer', customerId);
    return { ...session, sandbox: { id: sandbox.id, expiresAt: sandbox.expiresAt.toISOString() } };
  }

  /**
   * Sets the admin-slot cookie for the admin of the caller's own sandbox and answers 204, with no
   * token in the body: the admin tab gets its access token from `POST /auth/refresh` in the admin
   * slot. `authenticated` lets any signed-in caller in; the service refuses everyone but a live
   * sandbox's guest customer.
   */
  @Post('current/admin-session')
  @HttpCode(204)
  @Policy.authenticated()
  async adminSession(
    @CurrentActor() actor: Actor,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const adminId = await this.demo.adminOfCallersSandbox(actor);
    await this.sessions.issue(response, 'admin', adminId);
  }
}
