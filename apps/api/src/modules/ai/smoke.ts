import { APIError } from '@anthropic-ai/sdk';
import { bowlSuggestionsRequestSchema } from '@poke-life/contracts';
import { quoteBowl } from '@poke-life/domain';
import type { Clock } from '../../common/clock.js';
import type { AppConfig } from '../config/app-config.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AiBudget } from './ai-budget.js';
import type { AiClient, AiRequest, AiResponse } from './ai-client.js';
import { AiLimits } from './ai-limits.js';
import { API_ADDED_INPUT_TOKENS, MODEL_PRICES, sentBytes, usageOf } from './ai-pricing.js';
import { AiService } from './ai.service.js';

const REQUEST = bowlSuggestionsRequestSchema.parse({
  targetKcal: 600,
  diet: ['no-seafood'],
  locale: 'en',
});

export interface SmokeResult {
  report: Record<string, unknown>;
  checks: Record<string, boolean>;
}

/** The plan's `ai:smoke` request through the real service, as the dev seed's customer. */
export async function runSmoke(
  prisma: PrismaService,
  config: AppConfig,
  client: AiClient,
  clock: Clock,
): Promise<SmokeResult> {
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: 'customer@dev.poke' } });
  const budget = new AiBudget(prisma, clock);
  const own: {
    reserved?: number;
    reservationId?: string | null;
    request?: AiRequest;
    response?: AiResponse;
    failure?: unknown;
  } = {};
  const reserve = budget.reserve.bind(budget);
  budget.reserve = async (capUsd, caller, amountMicroUsd) => {
    own.reserved = amountMicroUsd;
    own.reservationId = await reserve(capUsd, caller, amountMicroUsd);
    return own.reservationId;
  };
  const watched: AiClient = {
    create: async (request) => {
      own.request = request;
      try {
        return (own.response = await client.create(request));
      } catch (error) {
        own.failure = error;
        throw error;
      }
    },
  };
  const ai = new AiService(prisma, clock, config, watched, new AiLimits(clock), budget);
  const view = await ai.suggest(
    { userId: customer.id, role: customer.role, sandboxId: null },
    { kind: 'ip', ip: 'ai-smoke' },
    REQUEST,
  );
  const catalog = await prisma.ingredient.findMany();
  const seafood = new Set(catalog.filter((c) => c.tags.includes('seafood')).map((c) => c.id));
  const { reserved, reservationId, request, response, failure } = own;
  const status = failure instanceof APIError ? (failure.status as number | undefined) : undefined;
  const geoRefused =
    status === 400 && failure instanceof Error && /inference_geo/i.test(failure.message);
  const usage = reservationId
    ? await prisma.aiUsage.findUnique({ where: { id: reservationId } })
    : null;
  const figures = (row: { costMicroUsd: number; inputTokens: number; outputTokens: number }) =>
    JSON.stringify([row.costMicroUsd, row.inputTokens, row.outputTokens]);
  const attempts = (response?.usage.iterations ?? []).map((attempt) => ({
    model: ('model' in attempt ? attempt.model : null) ?? response?.model,
    inputTokens: attempt.input_tokens,
    outputTokens: attempt.output_tokens,
  }));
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
    calledTheModelOnce: response !== undefined && usage !== null,
    costAtMostReservation:
      usage !== null && reserved !== undefined && usage.costMicroUsd <= reserved,
    everyAttemptModelPriced: attempts.every(
      (attempt) => attempt.model !== undefined && attempt.model in MODEL_PRICES,
    ),
    rowSettledFromThisResponse:
      usage !== null && response !== undefined && figures(usage) === figures(usageOf(response)),
  };
  return {
    checks,
    report: {
      inputTokens: request && {
        sentBytes: sentBytes(request),
        allowanceForWhatTheApiAdds: API_ADDED_INPUT_TOKENS,
        boundPerAttempt: sentBytes(request) + API_ADDED_INPUT_TOKENS,
        realPerAttempt: attempts.map((attempt) => attempt.inputTokens),
      },
      failure:
        failure === undefined
          ? null
          : {
              name: failure instanceof Error ? failure.name : typeof failure,
              status: status ?? null,
              geoRefused,
              meaning: geoRefused
                ? 'The workspace allows only US inference. ai sends inference_geo "global", the region its prices are for, so the solver answers every request until the workspace allows global inference.'
                : 'The call failed, so the solver answered.',
            },
      event: 'ai_smoke',
      source: view.source,
      suggestions: view.suggestions.map(({ name, kcal, priceVnd }) => ({ name, kcal, priceVnd })),
      reservedUsd: reserved === undefined ? null : reserved / 1e6,
      attempts,
      usage: usage && {
        model: usage.model,
        outcome: usage.outcome,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        costUsd: usage.costMicroUsd / 1e6,
      },
      checks,
    },
  };
}
