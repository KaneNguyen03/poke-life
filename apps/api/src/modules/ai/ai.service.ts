import { createHash, createHmac } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  bowlSuggestionsSchema,
  MAX_SUGGESTION_TEXT,
  type BowlSuggestion,
  type BowlSuggestionsRequest,
  type BowlSuggestionsView,
} from '@poke-life/contracts';
import {
  MAX_SUGGESTIONS,
  quoteBowl,
  repairBowl,
  solveBowls,
  type Selection,
} from '@poke-life/domain';
import type { Actor } from '../../common/actor.js';
import { Clock } from '../../common/clock.js';
import { AppConfig } from '../config/app-config.js';
import type { ClientKey } from '../http/client-ip.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiBudget, type Caller } from './ai-budget.js';
import { AI_CLIENT, isUnbilledFailure, type AiClient, type AiResponse } from './ai-client.js';
import { AiLimits } from './ai-limits.js';
import { reservationFor, SUGGESTION_MODEL, usageOf } from './ai-pricing.js';
import {
  candidatesFor,
  modelSuggestions,
  suggestionRequest,
  type Candidate,
  type Locale,
} from './ai-prompt.js';

const CACHE_TTL_MS = 86_400_000;
const TARGET_STEP_KCAL = 25;

export function aiIpHash(secret: string, client: ClientKey): string {
  const key = createHmac('sha256', secret).update('poke-life/ai-ip-hash/v1').digest();
  return createHmac('sha256', key)
    .update(client.kind === 'ip' ? `ip:${client.ip}` : 'shared')
    .digest('hex');
}

function clipped(text: string): string {
  const cut = text.trim().slice(0, MAX_SUGGESTION_TEXT);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

function cacheKey(
  request: BowlSuggestionsRequest,
  targetKcal: number,
  available: readonly { updatedAt: Date }[],
): string {
  const catalogVersion = [
    available.length,
    Math.max(0, ...available.map((row) => row.updatedAt.getTime())),
  ];
  const sorted = (values: readonly string[] = []) =>
    [...new Set(values.map((value) => value.toLowerCase()))].sort();
  return createHash('sha256')
    .update(
      JSON.stringify([
        targetKcal,
        sorted(request.exclude),
        sorted(request.diet),
        request.locale,
        catalogVersion,
      ]),
    )
    .digest('hex');
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(AppConfig) private readonly config: AppConfig,
    @Inject(AI_CLIENT) private readonly client: AiClient | null,
    @Inject(AiLimits) private readonly limits: AiLimits,
    @Inject(AiBudget) private readonly budget: AiBudget,
  ) {
    if (!client) this.logger.log('ai_fallback_only reason=ANTHROPIC_API_KEY_not_set');
    else if (!config.env.AI_MONTHLY_BUDGET_USD)
      this.logger.warn('ai_fallback_only reason=AI_MONTHLY_BUDGET_USD_not_a_positive_number');
  }

  /** Design §9: limits, then the cache, then the model under the cap, else the solver. */
  async suggest(
    actor: Actor,
    client: ClientKey,
    request: BowlSuggestionsRequest,
  ): Promise<BowlSuggestionsView> {
    this.limits.count(actor.userId, client);
    const targetKcal = Math.round(request.targetKcal / TARGET_STEP_KCAL) * TARGET_STEP_KCAL;
    const rows = await this.prisma.ingredient.findMany({
      where: { archivedAt: null, isAvailable: true },
      orderBy: { slug: 'asc' },
    });
    const key = cacheKey(request, targetKcal, rows);
    const cached = await this.prisma.aiSuggestionCache.findUnique({ where: { key } });
    const hit = cached && cached.expiresAt > this.clock.now();
    if (hit) return bowlSuggestionsSchema.parse(cached.response);

    const candidates = candidatesFor(rows, request.exclude, request.diet);
    const fallback: BowlSuggestionsView = {
      source: 'fallback',
      suggestions: solveBowls(candidates, targetKcal).map((items) =>
        this.solverSuggestion(candidates, items, targetKcal, request.locale),
      ),
    };
    if (!this.client || fallback.suggestions.length === 0) return fallback;

    const caller: Caller = {
      userId: actor.userId,
      ipHash: aiIpHash(this.config.env.JWT_SECRET, client),
    };
    const modelRequest = suggestionRequest(candidates, targetKcal, request.locale);
    const reserved = reservationFor(modelRequest);
    const cap = this.config.env.AI_MONTHLY_BUDGET_USD;
    const reservation = cap === undefined ? null : await this.budget.reserve(cap, caller, reserved);
    if (!reservation) {
      await this.budget.capped(caller);
      return fallback;
    }
    let response: AiResponse;
    try {
      response = await this.client.create(modelRequest);
    } catch (error) {
      this.logger.warn(
        `ai_call_failed error=${error instanceof Error ? error.name : typeof error}`,
      );
      if (isUnbilledFailure(error))
        await this.budget.settle(
          reservation,
          { model: SUGGESTION_MODEL, inputTokens: 0, outputTokens: 0, costMicroUsd: 0 },
          'error',
        );
      return fallback;
    }
    const usage = usageOf(response);
    if (usage.costMicroUsd > reserved)
      this.logger.error(
        `ai_cost_over_reservation reserved_micro_usd=${reserved} cost_micro_usd=${usage.costMicroUsd}`,
      );
    const repaired = (modelSuggestions(response, candidates) ?? [])
      .flatMap((suggestion) => {
        const bowl = repairBowl(candidates, suggestion.items, targetKcal);
        return bowl ? [{ ...suggestion, ...bowl }] : [];
      })
      .slice(0, MAX_SUGGESTIONS);
    if (repaired.length === 0) {
      await this.budget.settle(reservation, usage, 'fallback');
      return fallback;
    }
    await this.budget.settle(
      reservation,
      usage,
      repaired.some((bowl) => bowl.repaired) ? 'repaired' : 'model',
    );
    const view: BowlSuggestionsView = {
      source: 'model',
      suggestions: repaired.map((bowl) => {
        const named = this.solverSuggestion(candidates, bowl.items, targetKcal, request.locale);
        return {
          ...named,
          name: clipped(bowl.name) || named.name,
          reason: clipped(bowl.reason) || named.reason,
        };
      }),
    };
    const expiresAt = new Date(this.clock.now().getTime() + CACHE_TTL_MS);
    try {
      await this.prisma.aiSuggestionCache.upsert({
        where: { key },
        create: { key, response: view, expiresAt },
        update: { response: view, expiresAt },
      });
    } catch (error) {
      this.logger.error(
        `ai_cache_write_failed error=${error instanceof Error ? error.name : typeof error}`,
      );
    }
    return view;
  }

  private solverSuggestion(
    candidates: readonly Candidate[],
    items: Selection[],
    targetKcal: number,
    locale: Locale,
  ): BowlSuggestion {
    const quote = quoteBowl(candidates, items);
    if (!quote.ok) throw new Error('A suggested bowl broke a bowl rule');
    const proteins = candidates
      .filter((c) => c.category === 'PROTEIN' && items.some((i) => i.ingredientId === c.id))
      .map((ingredient) => (locale === 'vi' ? ingredient.nameVi : ingredient.nameEn))
      .join(' & ');
    return {
      name: (locale === 'vi' ? `Bát ${proteins}` : `${proteins} bowl`).slice(
        0,
        MAX_SUGGESTION_TEXT,
      ),
      reason:
        locale === 'vi'
          ? `${quote.kcal} kcal, cho mục tiêu ${targetKcal} kcal.`
          : `${quote.kcal} kcal, for a ${targetKcal} kcal target.`,
      items,
      kcal: quote.kcal,
      priceVnd: quote.priceVnd,
    };
  }
}
