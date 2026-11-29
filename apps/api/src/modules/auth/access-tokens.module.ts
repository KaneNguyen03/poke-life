import { Global, Module } from '@nestjs/common';
import { ACTOR_RESOLVER } from '../../common/actor.js';
import { ConfigModule } from '../config/config.module.js';
import { AccessTokens, BearerActorResolver } from './access-tokens.js';
import { Clock } from './clock.js';

/**
 * Binds the policy guard's `ACTOR_RESOLVER` to access-token verification. Global, because the guard
 * lives in the HTTP module, which may not import `auth` (design §6.6).
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    Clock,
    AccessTokens,
    BearerActorResolver,
    { provide: ACTOR_RESOLVER, useExisting: BearerActorResolver },
  ],
  exports: [Clock, AccessTokens, ACTOR_RESOLVER],
})
export class AccessTokensModule {}
