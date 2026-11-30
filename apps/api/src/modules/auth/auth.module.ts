import { Global, Module } from '@nestjs/common';
import { SESSION_ISSUER } from '../../common/session-issuer.js';
import { ConfigModule } from '../config/config.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccessTokensModule } from './access-tokens.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SlotSessionIssuer } from './session-issuer.js';

@Global()
@Module({
  imports: [ConfigModule, PrismaModule, UsersModule, AccessTokensModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SlotSessionIssuer,
    { provide: SESSION_ISSUER, useExisting: SlotSessionIssuer },
  ],
  exports: [SESSION_ISSUER],
})
export class AuthModule {}
