import { Global, Module } from '@nestjs/common';
import { ACTOR_RESOLVER, TOKEN_VERIFIER } from '../../common/actor.js';
import { ConfigModule } from '../config/config.module.js';
import { AccessTokens, BearerActorResolver } from './access-tokens.js';
import { Clock } from './clock.js';

/**
 * Binds the policy guard's `ACTOR_RESOLVER` and the realtime handshake's `TOKEN_VERIFIER` to
 * access-token verification. Global, because neither the HTTP module nor `realtime` may import
 * `auth` (design §6.6).
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    Clock,
    AccessTokens,
    BearerActorResolver,
    { provide: ACTOR_RESOLVER, useExisting: BearerActorResolver },
    { provide: TOKEN_VERIFIER, useExisting: AccessTokens },
  ],
  exports: [Clock, AccessTokens, ACTOR_RESOLVER, TOKEN_VERIFIER],
})
export class AccessTokensModule {}
