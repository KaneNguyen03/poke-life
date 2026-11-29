import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { UsersModule } from '../users/users.module.js';
import { DemoController } from './demo.controller.js';
import { DemoService } from './demo.service.js';
import { SandboxCleanup } from './sandbox-cleanup.js';

/**
 * Demo sandboxes (design §6.5). Sessions come from the auth module's global `SESSION_ISSUER`, and
 * the clock from its global `Clock`, since this module may import only `users` (design §6.6).
 */
@Module({
  imports: [ConfigModule, PrismaModule, UsersModule],
  controllers: [DemoController],
  providers: [DemoService, SandboxCleanup],
})
export class DemoModule {}
