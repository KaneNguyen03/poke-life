import type { IncomingMessage } from 'node:http';
import { Body, Controller, HttpCode, Inject, Post, Req } from '@nestjs/common';
import { bowlSuggestionsRequestSchema, type BowlSuggestionsView } from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { Policy } from '../../common/policy.js';
import { zodDto } from '../../common/zod-dto.js';
import { AppConfig } from '../config/app-config.js';
import { CLIENT_IP_HEADER, normalizeIp, resolveClientKey } from '../http/client-ip.js';
import { AiService } from './ai.service.js';

class BowlSuggestionsBody extends zodDto(bowlSuggestionsRequestSchema) {}

@Controller('ai')
export class AiController {
  private readonly trustedProxies: ReadonlySet<string>;

  constructor(
    @Inject(AiService) private readonly ai: AiService,
    @Inject(AppConfig) config: AppConfig,
  ) {
    this.trustedProxies = new Set(config.env.TRUSTED_PROXY_IPS.map(normalizeIp));
  }

  @Post('bowl-suggestions')
  @HttpCode(200)
  @Policy.authenticated()
  suggest(
    @CurrentActor() actor: Actor,
    @Req() request: IncomingMessage,
    @Body() body: BowlSuggestionsBody,
  ): Promise<BowlSuggestionsView> {
    const client = resolveClientKey(
      request.socket.remoteAddress,
      request.headers[CLIENT_IP_HEADER],
      this.trustedProxies,
    );
    return this.ai.suggest(actor, client, body);
  }
}
