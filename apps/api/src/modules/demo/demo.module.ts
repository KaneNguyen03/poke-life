import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { UsersModule } from '../users/users.module.js';
import { DemoController } from './demo.controller.js';
import { DemoService } from './demo.service.js';
import { SandboxCleanup } from './sandbox-cleanup.js';

@Module({
  imports: [ConfigModule, PrismaModule, UsersModule],
  controllers: [DemoController],
  providers: [DemoService, SandboxCleanup],
})
export class DemoModule {}
