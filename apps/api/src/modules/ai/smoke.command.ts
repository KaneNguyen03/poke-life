import 'reflect-metadata';
import { bowlSuggestionsRequestSchema } from '@poke-life/contracts';
import { quoteBowl } from '@poke-life/domain';
import { Clock } from '../../common/clock.js';
import { AppConfig } from '../config/app-config.js';
import { parseEnv } from '../config/config.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiBudget } from './ai-budget.js';
import { aiClientProvider } from './ai-client.js';
import { AiLimits } from './ai-limits.js';
import { MODEL_PRICES } from './ai-pricing.js';
import { AiService } from './ai.service.js';

const REQUEST = bowlSuggestionsRequestSchema.parse({
  targetKcal: 600,
  diet: ['no-seafood'],
  locale: 'en',
});

const config = new AppConfig(parseEnv(process.env));
const prisma = new PrismaService(config);
const clock = new Clock();
try {
  const client = aiClientProvider.useFactory(config);
  if (!client || config.env.AI_MONTHLY_BUDGET_USD === undefined)
    throw new Error('ANTHROPIC_API_KEY and AI_MONTHLY_BUDGET_USD must both be set');
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: 'customer@dev.poke' } });
  const rowsBefore = await prisma.aiUsage.count();
  const budget = new AiBudget(prisma, clock);
  let reserved: number | undefined;
  const reserve = budget.reserve.bind(budget);
  budget.reserve = (capUsd, caller, amountMicroUsd) => {
    reserved = amountMicroUsd;
    return reserve(capUsd, caller, amountMicroUsd);
  };
  const ai = new AiService(prisma, clock, config, client, new AiLimits(clock), budget);
  const view = await ai.suggest(
    { userId: customer.id, role: customer.role, sandboxId: null },
    { kind: 'ip', ip: 'ai-smoke' },
    REQUEST,
  );
  const catalog = await prisma.ingredient.findMany();
  const seafood = new Set(catalog.filter((c) => c.tags.includes('seafood')).map((c) => c.id));
  const usage = await prisma.aiUsage.findFirst({ orderBy: { createdAt: 'desc' } });
  const price = usage ? MODEL_PRICES[usage.model] : undefined;
  const checks = {
    sourceIsModel: view.source === 'model',
    oneToThreeBowls: view.suggestions.length >= 1 && view.suggestions.length <= 3,
    kcalFrom560To640: view.suggestions.every((s) => s.kcal >= 560 && s.kcal <= 640),
    kcalIsQuoteBowl: view.suggestions.every((s) => {
      const quote = quoteBowl(catalog, s.items);
      return quote.ok && quote.kcal === s.kcal && quote.priceVnd === s.priceVnd;
    }),
    nothingTaggedSeafood: view.suggestions.every((s) =>
      s.items.every((item) => !seafood.has(item.ingredientId)),
    ),
    oneNewUsageRow: (await prisma.aiUsage.count()) === rowsBefore + 1,
    costAtMostReservation:
      usage !== null && reserved !== undefined && usage.costMicroUsd <= reserved,
    costIsTokensTimesServedModelPrice:
      usage !== null &&
      price !== undefined &&
      usage.costMicroUsd === usage.inputTokens * price.input + usage.outputTokens * price.output,
  };
  console.log(
    JSON.stringify(
      {
        event: 'ai_smoke',
        source: view.source,
        suggestions: view.suggestions.map(({ name, kcal, priceVnd }) => ({ name, kcal, priceVnd })),
        reservedUsd: reserved === undefined ? null : reserved / 1e6,
        usage: usage && {
          model: usage.model,
          outcome: usage.outcome,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          costUsd: usage.costMicroUsd / 1e6,
        },
        checks,
      },
      null,
      2,
    ),
  );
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
