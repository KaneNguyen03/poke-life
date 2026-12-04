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

  @Post('current/admin-session')
  @HttpCode(204)
  @Policy.authenticated()
  @RateLimit('writes')
  async adminSession(
    @CurrentActor() actor: Actor,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const adminId = await this.demo.adminOfCallersSandbox(actor);
    await this.sessions.issue(response, 'admin', adminId);
  }
}
