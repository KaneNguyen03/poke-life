import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AiBudget } from './ai-budget.js';
import { aiClientProvider } from './ai-client.js';
import { AiLimits } from './ai-limits.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [AiController],
  providers: [aiClientProvider, AiLimits, AiBudget, AiService],
})
export class AiModule {}
