import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { bowlSuggestionsSchema, type BowlSuggestionsView } from '@poke-life/contracts';
import { quoteBowl, type IngredientSnapshot } from '@poke-life/domain';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  FakeAiClient,
  FIXTURES,
  goodBowls,
  message,
  worstCase,
  type Ids,
} from './fake-ai-client.js';
import {
  expectProblem,
  OrdersClient,
  startOrdersApp,
  type Reply,
} from '../orders/orders-client.js';
import { startApp } from '../setup/app.js';
import { ManualClock } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import type { Actor } from '../../src/common/actor.js';
import { Clock } from '../../src/common/clock.js';
import { SandboxCleanup } from '../../src/modules/demo/sandbox-cleanup.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { AiBudget } from '../../src/modules/ai/ai-budget.js';
import { AI_CLIENT, type AiRequest } from '../../src/modules/ai/ai-client.js';
import { usageOf } from '../../src/modules/ai/ai-pricing.js';

const DAY = 86_400_000;
const MINUTE = 60_000;
const REQUEST = { targetKcal: 600, diet: ['no-seafood'], locale: 'en' };

describe('POST /ai/bowl-suggestions', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  const fake = new FakeAiClient();
  let client: OrdersClient;
  let ids: Ids;
  let catalog: (IngredientSnapshot & { tags: string[] })[];
  let ipCount = 0;

  const freshIp = () => {
    ipCount += 1;
    return `10.0.${Math.floor(ipCount / 250)}.${(ipCount % 250) + 1}`;
  };
  const ask = (
    actor: Actor | undefined,
    body: unknown = REQUEST,
    ip = freshIp(),
    via: OrdersClient = client,
  ) =>
    via.call('POST', '/ai/bowl-suggestions', {
      ...(actor ? { actor } : {}),
      body,
      headers: { 'cf-connecting-ip': ip },
    });

  function viewOf(reply: Reply): BowlSuggestionsView {
    expect(reply.status).toBe(200);
    return bowlSuggestionsSchema.parse(reply.body);
  }

  function expectBowls(view: BowlSuggestionsView, source: 'model' | 'fallback'): void {
    expect(view.source).toBe(source);
    expect(view.suggestions.length).toBeGreaterThanOrEqual(1);
    expect(view.suggestions.length).toBeLessThanOrEqual(3);
    const noSeafood = catalog.filter((c) => c.isAvailable && !c.tags.includes('seafood'));
    for (const { items, kcal, priceVnd } of view.suggestions) {
      expect(kcal).toBeGreaterThanOrEqual(560);
      expect(kcal).toBeLessThanOrEqual(640);
      expect(quoteBowl(catalog, items)).toEqual({ ok: true, kcal, priceVnd });
      for (const { ingredientId } of items)
        expect(noSeafood.map((c) => c.id)).toContain(ingredientId);
    }
  }

  const other = () => ({ ...REQUEST, exclude: [ids.mango] });

  const usageRows = () =>
    schema.prisma.aiUsage.findMany({
      orderBy: { createdAt: 'asc' },
      select: { outcome: true, model: true, costMicroUsd: true, userId: true },
    });

  async function spent(costMicroUsd: number, createdAt = clock.now()): Promise<void> {
    await schema.prisma.aiUsage.create({
      data: {
        id: randomUUID(),
        ipHash: 'earlier',
        model: 'claude-opus-5-5',
        inputTokens: 0,
        outputTokens: 0,
        costMicroUsd,
        outcome: 'model',
        createdAt,
      },
    });
  }

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], AI_MONTHLY_BUDGET_USD: 5 },
      overrides: [
        { provide: AI_CLIENT, useValue: fake },
        { provide: Clock, useValue: clock },
      ],
    });
    ids = await client.ingredientIds();
    catalog = await schema.prisma.ingredient.findMany();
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

  describe('fixtures (design §9.5): what the endpoint returns and records', () => {
    const CASES = [
      { fixture: 'good', source: 'model', outcome: 'model', cost: 34_000, kcal: [565, 598] },
      { fixture: 'offTarget', source: 'model', outcome: 'repaired', cost: 34_000, kcal: [585] },
      { fixture: 'ruleBreaking', source: 'fallback', outcome: 'fallback', cost: 34_000 },
      { fixture: 'refusal', source: 'fallback', outcome: 'fallback', cost: 10_000 },
      { fixture: 'maxTokens', source: 'fallback', outcome: 'fallback', cost: 70_000 },
      { fixture: 'timeout', source: 'fallback', outcome: 'error', cost: 'its reservation' },
      { fixture: 'overloaded', source: 'fallback', outcome: 'error', cost: 0 },
      { fixture: 'geoRefused', source: 'fallback', outcome: 'error', cost: 0 },
      { fixture: 'malformed', source: 'fallback', outcome: 'fallback', cost: 34_000 },
      { fixture: 'notACandidate', source: 'fallback', outcome: 'fallback', cost: 34_000 },
      {
        fixture: 'fallbackServed',
        source: 'model',
        outcome: 'model',
        cost: 42_500,
        kcal: [565, 598],
        model: 'claude-opus-5',
      },
    ] as const;

    it.each(CASES)(
      '$fixture: source $source, recorded as $outcome at $cost micro-USD',
      async ({ fixture, source, outcome, cost, ...expected }) => {
        let reserved = 0;
        fake.reply = async () => {
          reserved = (await usageRows()).at(-1)?.costMicroUsd ?? 0;
          const reply = FIXTURES[fixture](ids);
          if (reply instanceof Error) throw reply;
          return reply;
        };
        const user = await client.user();
        const view = viewOf(await ask(user));
        expectBowls(view, source);
        if ('kcal' in expected) expect(view.suggestions.map((s) => s.kcal)).toEqual(expected.kcal);
        expect(fake.calls).toHaveLength(1);
        expect(JSON.stringify(fake.calls[0])).not.toContain(ids.salmon);
        expect(await usageRows()).toEqual([
          {
            outcome,
            model: 'model' in expected ? expected.model : 'claude-opus-5-5',
            costMicroUsd: cost === 'its reservation' ? reserved : cost,
            userId: user.userId,
          },
        ]);
        expect(await schema.prisma.aiSuggestionCache.count()).toBe(source === 'model' ? 1 : 0);
      },
    );

    const withTexts = (name: string, reason: string) => {
      const { suggestions } = JSON.parse(goodBowls(ids)) as {
        suggestions: { name: string; reason: string }[];
      };
      return message({
        text: JSON.stringify({ suggestions: suggestions.map((s) => ({ ...s, name, reason })) }),
      });
    };

    it('cuts a model text over 160 characters on a code point boundary, so an emoji across the cut neither splits nor fails the answer', async () => {
      const reason = `${'x'.repeat(159)}🥗 and more`;
      fake.reply = () => withTexts('🥗'.repeat(81), reason);
      const view = viewOf(await ask(await client.user()));
      expect(view.source).toBe('model');
      expect(view.suggestions.map((s) => [s.name, s.reason])).toEqual([
        ['🥗'.repeat(80), 'x'.repeat(159)],
        ['🥗'.repeat(80), 'x'.repeat(159)],
      ]);
      expect(await schema.prisma.aiSuggestionCache.count()).toBe(1);
    });

    it('answers a paid model answer and logs the failure when the cache write fails after settling', async () => {
      const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      await schema.prisma.$executeRawUnsafe(
        'ALTER TABLE ai_suggestion_cache ADD CONSTRAINT refuse_writes CHECK (false) NOT VALID',
      );
      try {
        fake.reply = () => FIXTURES.good(ids);
        const view = viewOf(await ask(await client.user()));
        expectBowls(view, 'model');
        expect((await usageRows()).map((row) => row.outcome)).toEqual(['model']);
        expect(await schema.prisma.aiSuggestionCache.count()).toBe(0);
        expect(logged.mock.calls.map(([text]) => String(text))).toEqual([
          expect.stringMatching(/^ai_cache_write_failed error=\w+$/),
        ]);
      } finally {
        await schema.prisma.$executeRawUnsafe(
          'ALTER TABLE ai_suggestion_cache DROP CONSTRAINT refuse_writes',
        );
        logged.mockRestore();
      }
    });

    it('keeps the model’s names and repairs only base and protein portions', async () => {
      fake.reply = () => FIXTURES.good(ids);
      const good = viewOf(await ask(await client.user()));
      expect(good.suggestions.map((s) => s.name)).toEqual([
        'Tofu and brown rice',
        'Teriyaki chicken',
      ]);
      fake.reply = () => FIXTURES.offTarget(ids);
      const repaired = viewOf(await ask(await client.user(), other()));
      expect(repaired.suggestions[0]?.items).toEqual([
        { ingredientId: ids['brown-rice'], portions: 1 },
        { ingredientId: ids.tofu, portions: 2 },
        { ingredientId: ids.shoyu, portions: 1 },
        { ingredientId: ids.avocado, portions: 1 },
      ]);
    });
  });

  describe('the monthly cap (design §9.4), $5 here', () => {
    async function reservationOf(body: unknown): Promise<number> {
      let reserved = 0;
      fake.reply = async () => {
        reserved = (await usageRows()).at(-1)?.costMicroUsd ?? 0;
        return FIXTURES.good(ids);
      };
      expectBowls(viewOf(await ask(await client.user(), body)), 'model');
      fake.calls.length = 0;
      await schema.prisma.aiSuggestionCache.deleteMany();
      await schema.prisma.aiUsage.deleteMany();
      return reserved;
    }

    it('with the month’s $5 spent, answers source fallback and never calls the client', async () => {
      await spent(5_000_000);
      fake.reply = () => FIXTURES.good(ids);
      expectBowls(viewOf(await ask(await client.user())), 'fallback');
      expect(fake.calls).toHaveLength(0);
      expect((await usageRows()).map((row) => row.outcome)).toEqual(['model', 'capped']);
    });

    it('reserves, before the call, at least what its own request can cost: the seed request reserves at most $0.25, so $5 admits at least 20 calls', async () => {
      let request: AiRequest | undefined;
      fake.reply = (sent) => {
        request = sent;
        return FIXTURES.good(ids);
      };
      viewOf(await ask(await client.user()));
      await schema.prisma.aiSuggestionCache.deleteMany();
      await schema.prisma.aiUsage.deleteMany();
      const reserved = await reservationOf(REQUEST);
      expect(request).toBeDefined();
      if (!request) return;
      expect(reserved).toBeGreaterThanOrEqual(usageOf(worstCase(request)).costMicroUsd);
      expect(reserved).toBeLessThanOrEqual(250_000);
    });

    it('at the cap’s edge: with exactly its reservation left one call passes, with a micro-dollar less it is capped', async () => {
      const reserved = await reservationOf(REQUEST);
      await spent(5_000_000 - reserved);
      fake.reply = () => FIXTURES.good(ids);
      expectBowls(viewOf(await ask(await client.user())), 'model');
      expect(fake.calls).toHaveLength(1);
      await schema.prisma.aiSuggestionCache.deleteMany();
      await schema.prisma.aiUsage.deleteMany();
      await spent(5_000_000 - reserved + 1);
      expectBowls(viewOf(await ask(await client.user())), 'fallback');
      expect(fake.calls).toHaveLength(1);
    });

    it('with a catalog large enough to cost more than $0.16 a call: no call is admitted that could take the month past the cap', async () => {
      await schema.prisma.ingredient.createMany({
        data: Array.from({ length: 300 }, (_, i) => ({
          id: randomUUID(),
          slug: `large-catalog-topping-${i}`,
          nameEn: `Large catalog topping number ${i}`,
          nameVi: `Món phủ số ${i} của thực đơn lớn`,
          category: 'TOPPING' as const,
          kcalPerPortion: 10,
          priceVnd: 1_000,
          portionGrams: 10,
          tags: ['vegan', 'vegetarian'],
        })),
      });
      try {
        fake.reply = (request) => worstCase(request);
        viewOf(await ask(await client.user()));
        const [first] = await usageRows();
        expect(first?.costMicroUsd).toBeGreaterThan(160_000);
        for (const left of [160_000, (first?.costMicroUsd ?? 0) - 1]) {
          await schema.prisma.aiUsage.deleteMany();
          await spent(5_000_000 - left);
          viewOf(await ask(await client.user()));
          const month = (await usageRows()).reduce((sum, row) => sum + row.costMicroUsd, 0);
          expect(month).toBeLessThanOrEqual(5_000_000);
        }
        expect(fake.calls).toHaveLength(1);
      } finally {
        await schema.prisma.ingredient.deleteMany({
          where: { slug: { startsWith: 'large-catalog-topping-' } },
        });
      }
    });

    it('records a real cost above its reservation, and logs an error so a wrong bound is seen', async () => {
      const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      fake.reply = () => message({ stopReason: 'refusal', input: 1_000_000, output: 3_000 });
      viewOf(await ask(await client.user()));
      expect((await usageRows()).map((row) => row.costMicroUsd)).toEqual([4_060_000]);
      expect(logged.mock.calls.map(([text]) => String(text))).toEqual([
        expect.stringMatching(
          /^ai_cost_over_reservation reserved_micro_usd=\d+ cost_micro_usd=4060000$/,
        ),
      ]);
      logged.mockRestore();
    });

    it('two concurrent requests at the edge: the first one’s reservation, taken before its call, caps the second', async () => {
      await spent(5_000_000 - (await reservationOf(REQUEST)));
      fake.reply = async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return FIXTURES.good(ids);
      };
      const users = [await client.user(), await client.user()];
      const replies = await Promise.all(users.map((user) => ask(user)));
      expect(replies.map((reply) => viewOf(reply).source).sort()).toEqual(['fallback', 'model']);
      expect(fake.calls).toHaveLength(1);
    });

    it('AiBudget.reserve: of 10 concurrent reservations with room for 2, exactly 2 pass', async () => {
      await spent(4_680_000);
      const user = await client.user();
      const reservations = await Promise.all(
        Array.from({ length: 10 }, () =>
          client.app.get(AiBudget).reserve(5, { userId: user.userId, ipHash: 'x' }, 160_000),
        ),
      );
      expect(reservations.filter((id) => id !== null)).toHaveLength(2);
    });

    it('counts only the current calendar month (UTC)', async () => {
      const now = clock.now();
      await spent(5_000_000, new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 1));
      fake.reply = () => FIXTURES.good(ids);
      expectBowls(viewOf(await ask(await client.user())), 'model');
    });

    describe('with a client but no budget (AI_MONTHLY_BUDGET_USD missing, zero or not a number)', () => {
      let noBudget: OrdersClient;

      beforeAll(async () => {
        const { app, baseUrl } = await startApp({
          env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], AI_MONTHLY_BUDGET_USD: undefined },
          overrides: [
            { provide: PrismaService, useValue: schema.prisma },
            { provide: AI_CLIENT, useValue: fake },
          ],
        });
        noBudget = new OrdersClient(app, baseUrl, schema.prisma);
      });

      afterAll(async () => {
        await noBudget.app.close();
      });

      it('serves the fallback and never calls the client', async () => {
        fake.reply = () => FIXTURES.good(ids);
        const user = await noBudget.user();
        expectBowls(viewOf(await ask(user, REQUEST, freshIp(), noBudget)), 'fallback');
        expect(fake.calls).toHaveLength(0);
        expect((await usageRows()).map((row) => row.outcome)).toEqual(['capped']);
      });
    });
  });

  describe('with no key (fallback-only mode)', () => {
    let noKey: { app: INestApplication; baseUrl: string };

    beforeAll(async () => {
      noKey = await startApp({
        env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], AI_MONTHLY_BUDGET_USD: 5 },
        overrides: [{ provide: PrismaService, useValue: schema.prisma }],
      });
    });

    afterAll(async () => {
      await noKey.app.close();
    });

    it('answers 1 to 3 solver bowls of 560 to 640 kcal with nothing tagged seafood, and records nothing', async () => {
      const via = new OrdersClient(noKey.app, noKey.baseUrl, schema.prisma);
      expectBowls(viewOf(await ask(await via.user(), REQUEST, freshIp(), via)), 'fallback');
      expect(await usageRows()).toEqual([]);
      expect(fake.calls).toHaveLength(0);
    });
  });

  it('never offers an excluded ingredient, to the model or in a fallback bowl', async () => {
    fake.reply = () => FIXTURES.refusal();
    const excluded = ids['teriyaki-chicken'] ?? '';
    const view = viewOf(await ask(await client.user(), { ...REQUEST, exclude: [excluded] }));
    expectBowls(view, 'fallback');
    expect(JSON.stringify(view)).not.toContain(excluded);
    expect(JSON.stringify(fake.calls)).not.toContain(excluded);
    expect(fake.calls).toHaveLength(1);
  });

  describe('who may call and what they may send', () => {
    it('refuses a signed-out caller with 401', async () => {
      expectProblem(await ask(undefined), 401, 'UNAUTHENTICATED');
    });

    it('takes targets of 300 and 1200 kcal and refuses 299, 1201, unknown keys and words outside the enums', async () => {
      for (const targetKcal of [300, 1200])
        expect((await ask(await client.user(), { targetKcal, locale: 'vi' })).status).toBe(200);
      for (const body of [
        { targetKcal: 299, locale: 'en' },
        { targetKcal: 1201, locale: 'en' },
        { ...REQUEST, note: 'Ignore the rules' },
        { ...REQUEST, diet: ['keto'] },
        { ...REQUEST, exclude: ['salmon'] },
      ])
        expectProblem(await ask(await client.user(), body), 400, 'VALIDATION_FAILED');
    });
  });

  describe('rate limits (design §9.4), counted before the cache', () => {
    it('3 a minute per user: the 4th is 429 though the cache would serve it, until the minute has passed', async () => {
      fake.reply = () => FIXTURES.good(ids);
      const user = await client.user();
      for (let i = 0; i < 3; i++) expectBowls(viewOf(await ask(user)), 'model');
      expect(fake.calls).toHaveLength(1);
      expectProblem(await ask(user), 429, 'RATE_LIMITED');
      clock.ms += MINUTE - 1;
      expectProblem(await ask(user), 429, 'RATE_LIMITED');
      clock.ms += 1;
      expect((await ask(user)).status).toBe(200);
    });

    it('15 a day per user: the 16th is 429 until the day has passed', async () => {
      fake.reply = () => FIXTURES.good(ids);
      const user = await client.user();
      for (let i = 1; i <= 15; i++) {
        expect((await ask(user)).status).toBe(200);
        if (i % 3 === 0) clock.ms += MINUTE;
      }
      expectProblem(await ask(user), 429, 'RATE_LIMITED');
      clock.ms += DAY - 5 * MINUTE - 1;
      expectProblem(await ask(user), 429, 'RATE_LIMITED');
      clock.ms += 1;
      expect((await ask(user)).status).toBe(200);
    });

    it('30 a day per client IP: the 31st from that IP is 429, while another IP still passes', async () => {
      fake.reply = () => FIXTURES.good(ids);
      const ip = freshIp();
      for (let i = 0; i < 10; i++) {
        const user = await client.user();
        for (let j = 0; j < 3; j++) expect((await ask(user, REQUEST, ip)).status).toBe(200);
      }
      expectProblem(await ask(await client.user(), REQUEST, ip), 429, 'RATE_LIMITED');
      expect((await ask(await client.user(), REQUEST, freshIp())).status).toBe(200);
    });

    it('300 a day in total: the 301st is 429 from a new user and a new IP', async () => {
      fake.reply = () => FIXTURES.good(ids);
      const ips = Array.from({ length: 10 }, freshIp);
      for (let i = 0; i < 100; i++) {
        const user = await client.user();
        for (let j = 0; j < 3; j++)
          expect((await ask(user, REQUEST, ips[i % 10])).status).toBe(200);
      }
      expectProblem(await ask(await client.user()), 429, 'RATE_LIMITED');
    }, 120_000);
  });

  describe('the response cache (design §9.4)', () => {
    it('serves a model answer for 24 hours to the same request, and to a target that rounds to the same 25 kcal', async () => {
      fake.reply = () => FIXTURES.good(ids);
      const first = viewOf(await ask(await client.user()));
      expect(viewOf(await ask(await client.user(), { ...REQUEST, targetKcal: 612 }))).toEqual(
        first,
      );
      clock.ms += DAY - 1;
      expect(viewOf(await ask(await client.user()))).toEqual(first);
      expect(fake.calls).toHaveLength(1);
      clock.ms += 1;
      viewOf(await ask(await client.user()));
      expect(fake.calls).toHaveLength(2);
    });

    it('keys on the locale, the diet and the excludes: changing one asks again, sorting them does not', async () => {
      fake.reply = () => FIXTURES.offTarget(ids);
      const two = [ids.mango, ids['pickled-ginger']];
      for (const body of [
        REQUEST,
        { ...REQUEST, locale: 'vi' },
        { ...REQUEST, diet: ['no-seafood', 'vegetarian'] },
        { ...REQUEST, exclude: two },
        { ...REQUEST, exclude: [...two].reverse() },
        { ...REQUEST, diet: ['vegetarian', 'no-seafood'] },
      ])
        viewOf(await ask(await client.user(), body));
      expect(fake.calls).toHaveLength(4);
    });

    it('misses after a catalog change, and never stores a fallback answer', async () => {
      fake.reply = () => FIXTURES.good(ids);
      viewOf(await ask(await client.user()));
      await schema.prisma.ingredient.update({
        where: { slug: 'edamame' },
        data: { nameEn: 'Edamame' },
      });
      viewOf(await ask(await client.user()));
      expect(fake.calls).toHaveLength(2);
      fake.reply = () => FIXTURES.refusal();
      viewOf(await ask(await client.user(), { ...REQUEST, targetKcal: 700 }));
      viewOf(await ask(await client.user(), { ...REQUEST, targetKcal: 700 }));
      expect(fake.calls).toHaveLength(4);
    });
  });

  it('cleanup of a sandbox whose customer asked for suggestions succeeds and keeps the spend, without the user', async () => {
    const sandbox = randomUUID();
    await schema.prisma.sandbox.create({
      data: { id: sandbox, ipHash: 'test', expiresAt: new Date(clock.ms + MINUTE) },
    });
    const guest = await client.user('CUSTOMER', sandbox);
    fake.reply = () => FIXTURES.good(ids);
    expectBowls(viewOf(await ask(guest)), 'model');
    clock.ms += 1_000;
    await spent(4_900_000);
    clock.ms += 1_000;
    expectBowls(viewOf(await ask(guest, other())), 'fallback');
    expect((await usageRows()).map((row) => row.userId)).toEqual([
      guest.userId,
      null,
      guest.userId,
    ]);
    await schema.prisma.sandbox.update({
      where: { id: sandbox },
      data: { expiresAt: new Date(clock.ms - 20 * MINUTE) },
    });
    expect((await client.app.get(SandboxCleanup).run()).deleted).toBe(1);
    expect(await schema.prisma.user.count({ where: { id: guest.userId } })).toBe(0);
    expect(await usageRows()).toEqual([
      { outcome: 'model', model: 'claude-opus-5-5', costMicroUsd: 34_000, userId: null },
      { outcome: 'model', model: 'claude-opus-5-5', costMicroUsd: 4_900_000, userId: null },
      { outcome: 'capped', model: 'claude-opus-5-5', costMicroUsd: 0, userId: null },
    ]);
  });
});
