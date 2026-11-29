import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE, DiscoveryModule } from '@nestjs/core';
import { ACTOR_RESOLVER } from '../../common/actor.js';
import { ConfigModule } from '../config/config.module.js';
import { PolicyBootCheck } from './policy-boot-check.js';
import { anonymousActorResolver, PolicyGuard } from './policy.guard.js';
import { ProblemFilter } from './problem.filter.js';
import { RateLimitGuard } from './rate-limit.guard.js';
import { RateLimiter } from './rate-limiter.js';
import { RouteRegistry } from './routes.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

/**
 * The HTTP foundation every route runs through (design §6.1, §6.3): Zod validation, problem+json
 * errors, the policy guard with its boot check, client IP and rate limits. Guards run in the order
 * listed: policy first, so per-user limits know the caller.
 */
@Module({
  imports: [ConfigModule, DiscoveryModule],
  providers: [
    { provide: ACTOR_RESOLVER, useValue: anonymousActorResolver },
    { provide: RateLimiter, useFactory: () => new RateLimiter() },
    RouteRegistry,
    PolicyBootCheck,
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_FILTER, useClass: ProblemFilter },
    { provide: APP_GUARD, useClass: PolicyGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
  exports: [RouteRegistry, RateLimiter],
})
export class HttpModule {}
