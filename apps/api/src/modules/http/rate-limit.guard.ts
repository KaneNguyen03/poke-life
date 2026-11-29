import type { IncomingMessage } from 'node:http';
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getActor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { AppConfig } from '../config/app-config.js';
import { CLIENT_IP_HEADER, normalizeIp, resolveClientKey } from './client-ip.js';
import { RATE_LIMIT_METADATA } from './rate-limit.decorator.js';
import { bucketFor, RateLimiter, type RateLimitName } from './rate-limiter.js';

/** Counts requests to routes marked `@RateLimit(...)`. Runs after the policy guard. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly trustedProxies: ReadonlySet<string>;

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(AppConfig) config: AppConfig,
  ) {
    this.trustedProxies = new Set(config.env.TRUSTED_PROXY_IPS.map(normalizeIp));
  }

  canActivate(context: ExecutionContext): boolean {
    const name = this.reflector.getAllAndOverride<RateLimitName | undefined>(RATE_LIMIT_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!name) return true;
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const client = resolveClientKey(
      request.socket.remoteAddress,
      request.headers[CLIENT_IP_HEADER],
      this.trustedProxies,
    );
    const { key, rule } = bucketFor(name, client, getActor(request)?.userId);
    const result = this.limiter.hit(key, rule);
    if (result.allowed) return true;
    throw new AppError('RATE_LIMITED', `Too many requests. Try again in ${result.retryAfter} s.`, {
      headers: { 'Retry-After': String(result.retryAfter) },
    });
  }
}
