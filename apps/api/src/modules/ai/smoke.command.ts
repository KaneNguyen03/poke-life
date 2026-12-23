import 'reflect-metadata';
import { Clock } from '../../common/clock.js';
import { AppConfig } from '../config/app-config.js';
import { parseEnv } from '../config/config.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { aiClientProvider } from './ai-client.js';
import { runSmoke } from './smoke.js';

const config = new AppConfig(parseEnv(process.env));
const prisma = new PrismaService(config);
try {
  const client = aiClientProvider.useFactory(config);
  if (!client || config.env.AI_MONTHLY_BUDGET_USD === undefined)
    throw new Error('ANTHROPIC_API_KEY and AI_MONTHLY_BUDGET_USD must both be set');
  const { report, checks } = await runSmoke(prisma, config, client, new Clock());
  console.log(JSON.stringify(report, null, 2));
  if (!Object.values(checks).every(Boolean)) process.exitCode = 1;
} catch (error) {
  console.error(
    JSON.stringify({
      event: 'ai_smoke_failed',
      error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    }),
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
