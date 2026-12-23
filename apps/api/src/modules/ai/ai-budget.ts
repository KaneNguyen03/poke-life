import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SUGGESTION_MODEL, type CallUsage } from './ai-pricing.js';

export const AI_BUDGET_ADVISORY_LOCK = 0x706f6b6519n;

export type AiOutcome = 'model' | 'repaired' | 'fallback' | 'capped' | 'error';

export interface Caller {
  userId: string;
  ipHash: string;
}

/**
 * The monthly cap of design §9.4, in `ai_usage`. A reservation is a row of the call's bound, written
 * as `error` until the call settles it, so a call that never settles stays counted.
 */
@Injectable()
export class AiBudget {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  /**
   * The id of a new reservation of `amountMicroUsd`, or `null` when it would take this month's
   * spend past `capUsd`.
   * One transaction-scoped advisory lock orders the check and the insert of every reservation, so
   * two requests cannot both pass on the same remaining budget.
   */
  async reserve(capUsd: number, caller: Caller, amountMicroUsd: number): Promise<string | null> {
    const now = this.clock.now();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AI_BUDGET_ADVISORY_LOCK}::bigint)`;
      const spent = await tx.aiUsage.aggregate({
        _sum: { costMicroUsd: true },
        where: { createdAt: { gte: monthStart } },
      });
      if ((spent._sum.costMicroUsd ?? 0) + amountMicroUsd > Math.round(capUsd * 1e6)) return null;
      const id = randomUUID();
      await tx.aiUsage.create({
        data: {
          id,
          ...caller,
          model: SUGGESTION_MODEL,
          inputTokens: 0,
          outputTokens: 0,
          costMicroUsd: amountMicroUsd,
          outcome: 'error',
          createdAt: now,
        },
      });
      return id;
    });
  }

  async settle(id: string, usage: CallUsage, outcome: AiOutcome): Promise<void> {
    await this.prisma.aiUsage.update({ where: { id }, data: { ...usage, outcome } });
  }

  async capped(caller: Caller): Promise<void> {
    await this.prisma.aiUsage.create({
      data: {
        id: randomUUID(),
        ...caller,
        model: SUGGESTION_MODEL,
        inputTokens: 0,
        outputTokens: 0,
        costMicroUsd: 0,
        outcome: 'capped',
        createdAt: this.clock.now(),
      },
    });
  }
}
