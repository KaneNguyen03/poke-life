import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FakeAiClient, FIXTURES, goodBowls, message, worstCase, type Ids } from './fake-ai-client.js';
import { OrdersClient, startOrdersApp } from '../orders/orders-client.js';
import { ManualClock } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import { Clock } from '../../src/common/clock.js';
import { AiBudget } from '../../src/modules/ai/ai-budget.js';
import { AI_CLIENT } from '../../src/modules/ai/ai-client.js';

const DAY = 86_400_000;
const CAP = 5_000_000;
const LABEL = process.env.QA_LABEL ?? 'unlabelled';
const report = (o: Record<string, unknown>) => {
  const line = `QA_ROUND ${JSON.stringify({ label: LABEL, ...o })}`;
  console.log(line);
  if (process.env.QA_OUT) appendFileSync(process.env.QA_OUT, `${line}\n`);
};

describe(`QA re-review (${LABEL})`, () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  const fake = new FakeAiClient();
  let client: OrdersClient;
  let ids: Ids;
  let ipCount = 0;
  const freshIp = () => {
    ipCount += 1;
    return `10.8.${Math.floor(ipCount / 250)}.${(ipCount % 250) + 1}`;
  };
  const body = () => ({ targetKcal: 600, diet: ['no-seafood'], locale: 'en', exclude: [randomUUID()] });
  const ask = (actor: Awaited<ReturnType<OrdersClient['user']>>, b: unknown = body()) =>
    client.call('POST', '/ai/bowl-suggestions', { actor, body: b, headers: { 'cf-connecting-ip': freshIp() } });
  const monthSum = async () =>
    (await schema.prisma.aiUsage.aggregate({ _sum: { costMicroUsd: true } }))._sum.costMicroUsd ?? 0;
  const spend = (costMicroUsd: number) =>
    schema.prisma.aiUsage.create({
      data: { id: randomUUID(), ipHash: 'earlier', model: 'claude-opus-5-5', inputTokens: 0, outputTokens: 0, costMicroUsd, outcome: 'model', createdAt: clock.now() },
    });

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], AI_MONTHLY_BUDGET_USD: 5 },
      overrides: [
        { provide: AI_CLIENT, useValue: fake },
        { provide: Clock, useValue: clock },
      ],
    });
    ids = await client.ingredientIds();
  });

  afterEach(async () => {
    clock.ms += DAY;
    fake.calls.length = 0;
    fake.reply = () => new Error('No fixture set for this call');
    await schema.prisma.aiSuggestionCache.deleteMany();
    await schema.prisma.aiUsage.deleteMany();
  });

  afterAll(async () => {
    await client.app.close();
  });

  describe('large catalog (300 extra toppings), worst-case replies', () => {
    let reserved = 0;

    beforeAll(async () => {
      await schema.prisma.ingredient.createMany({
        data: Array.from({ length: 300 }, (_, i) => ({
          id: randomUUID(),
          slug: `qa-topping-${i}`,
          nameEn: `QA large catalog topping number ${i}`,
          nameVi: `Món phủ thử số ${i} của thực đơn lớn`,
          category: 'TOPPING' as const,
          kcalPerPortion: 10,
          priceVnd: 1_000,
          portionGrams: 10,
          tags: ['vegan', 'vegetarian'],
        })),
      });
      fake.reply = async () => {
        reserved = (await schema.prisma.aiUsage.findFirst({ orderBy: { createdAt: 'desc' } }))?.costMicroUsd ?? 0;
        return FIXTURES.good(ids);
      };
      await ask(await client.user());
      await schema.prisma.aiSuggestionCache.deleteMany();
      await schema.prisma.aiUsage.deleteMany();
      fake.calls.length = 0;
      report({ reservationLargeCatalogMicroUsd: reserved });
    });

    async function round(n: number, room: number, emptyMonth = false) {
      await schema.prisma.aiUsage.deleteMany();
      await schema.prisma.aiSuggestionCache.deleteMany();
      fake.calls.length = 0;
      const spent = emptyMonth ? 0 : CAP - room * reserved;
      if (spent > 0) await spend(spent);
      let peak = 0;
      const costs: number[] = [];
      fake.reply = async (request) => {
        peak = Math.max(peak, await monthSum());
        await new Promise((resolve) => setTimeout(resolve, 300));
        const reply = worstCase(request);
        return reply;
      };
      const users = await Promise.all(Array.from({ length: n }, () => client.user()));
      const replies = await Promise.all(users.map((u) => ask(u)));
      const rows = await schema.prisma.aiUsage.findMany({ select: { outcome: true, costMicroUsd: true } });
      for (const r of rows) if (r.outcome !== 'capped' && r.costMicroUsd !== spent) costs.push(r.costMicroUsd);
      const finalSum = await monthSum();
      const result = {
        n,
        room,
        reserved,
        spentBefore: spent,
        statuses: [...new Set(replies.map((r) => r.status))],
        modelCalls: fake.calls.length,
        capped: rows.filter((r) => r.outcome === 'capped').length,
        peakReservedMicroUsd: peak,
        finalMonthMicroUsd: finalSum,
        overCapMicroUsd: Math.max(0, finalSum - CAP, peak - CAP),
        maxSettledCost: Math.max(0, ...costs),
      };
      report(result);
      return result;
    }

    it('2 concurrent with room for 1, ten rounds', async () => {
      const r = [];
      for (let i = 0; i < 10; i++) r.push(await round(2, 1));
      for (const x of r) expect.soft(x.overCapMicroUsd).toBe(0);
    }, 180_000);

    it('20 concurrent with room for 1, five rounds', async () => {
      const r = [];
      for (let i = 0; i < 5; i++) r.push(await round(20, 1));
      for (const x of r) expect.soft(x.overCapMicroUsd).toBe(0);
    }, 180_000);

    it('20 concurrent with room for 3, five rounds', async () => {
      const r = [];
      for (let i = 0; i < 5; i++) r.push(await round(20, 3));
      for (const x of r) expect.soft(x.overCapMicroUsd).toBe(0);
    }, 180_000);

    it('12 concurrent from an empty month, three rounds', async () => {
      const r = [];
      for (let i = 0; i < 3; i++) r.push(await round(12, 0, true));
      for (const x of r) expect.soft(x.overCapMicroUsd).toBe(0);
    }, 180_000);

    it('service: 20 concurrent reserve of the large-catalog amount with room for 1', async () => {
      await spend(CAP - reserved);
      const user = await client.user();
      const got = await Promise.all(
        Array.from({ length: 20 }, () => client.app.get(AiBudget).reserve(5, { userId: user.userId, ipHash: 'x' }, reserved)),
      );
      const granted = got.filter((id) => id !== null).length;
      report({ service: true, n: 20, room: 1, granted, overCapMicroUsd: Math.max(0, (granted - 1) * reserved) });
      expect.soft(granted).toBe(1);
    });

    afterAll(async () => {
      await schema.prisma.ingredient.deleteMany({ where: { slug: { startsWith: 'qa-topping-' } } });
    });
  });

  describe('S2', () => {
    it('159 characters then an astral character: 200, a valid cached row, settled once', async () => {
      const settle = vi.spyOn(AiBudget.prototype, 'settle');
      const { suggestions } = JSON.parse(goodBowls(ids)) as { suggestions: { name: string; reason: string }[] };
      const reason = `${'a'.repeat(159)}\u{1F957} and more`;
      fake.reply = () => message({ text: JSON.stringify({ suggestions: suggestions.map((s) => ({ ...s, reason })) }) });
      const r = await ask(await client.user(), { targetKcal: 600, diet: ['no-seafood'], locale: 'en' });
      const cached = await schema.prisma.aiSuggestionCache.findMany();
      const rows = await schema.prisma.aiUsage.findMany({ select: { outcome: true, costMicroUsd: true } });
      const reasons = (r.body as { suggestions?: { reason: string }[] }).suggestions?.map((s) => s.reason) ?? [];
      const result = {
        s2: 'surrogate',
        status: r.status,
        source: (r.body as { source?: string }).source,
        reasonLengths: reasons.map((s) => s.length),
        reasonsWellFormed: reasons.every((s) => s.isWellFormed()),
        cacheRows: cached.length,
        cachedWellFormed: cached.every((c) => JSON.stringify(c.response).isWellFormed()),
        usage: rows,
        settleCalls: settle.mock.calls.length,
      };
      report(result);
      settle.mockRestore();
      expect(r.status).toBe(200);
      expect(result.settleCalls).toBe(1);
    });

    it('cache write that fails for another reason (key column too short): 200, logged, settled once', async () => {
      const settle = vi.spyOn(AiBudget.prototype, 'settle');
      const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      await schema.prisma.$executeRawUnsafe('ALTER TABLE ai_suggestion_cache ALTER COLUMN key TYPE varchar(8)');
      try {
        fake.reply = () => FIXTURES.good(ids);
        const r = await ask(await client.user(), { targetKcal: 600, diet: ['no-seafood'], locale: 'en' });
        const rows = await schema.prisma.aiUsage.findMany({ select: { outcome: true, costMicroUsd: true } });
        const result = {
          s2: 'cache-write-other-failure',
          status: r.status,
          source: (r.body as { source?: string }).source,
          cacheRows: await schema.prisma.aiSuggestionCache.count(),
          usage: rows,
          settleCalls: settle.mock.calls.length,
          errorLogs: logged.mock.calls.map(([t]) => String(t)),
          modelCalls: fake.calls.length,
        };
        report(result);
        expect(r.status).toBe(200);
        expect(result.settleCalls).toBe(1);
      } finally {
        await schema.prisma.$executeRawUnsafe('ALTER TABLE ai_suggestion_cache ALTER COLUMN key TYPE text');
        logged.mockRestore();
        settle.mockRestore();
      }
    });
  });
});
