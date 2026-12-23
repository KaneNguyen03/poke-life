import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { FakeAiClient, FIXTURES, type Ids } from './fake-ai-client.js';
import { OrdersClient, startOrdersApp } from '../orders/orders-client.js';
import { ManualClock } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import { Clock } from '../../src/common/clock.js';
import { AiBudget } from '../../src/modules/ai/ai-budget.js';
import { AI_CLIENT } from '../../src/modules/ai/ai-client.js';

const DAY = 86_400_000;
const CAP = 5_000_000;
const RESERVATION = 160_000;
const LABEL = process.env.QA_LABEL ?? 'unlabelled';
const report = (line: string) => {
  console.log(line);
  if (process.env.QA_OUT) appendFileSync(process.env.QA_OUT, `${line}\n`);
};

describe(`QA lock break (${LABEL})`, () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  const fake = new FakeAiClient();
  let client: OrdersClient;
  let ids: Ids;
  let ipCount = 0;
  const freshIp = () => {
    ipCount += 1;
    return `10.9.${Math.floor(ipCount / 250)}.${(ipCount % 250) + 1}`;
  };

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
    await schema.prisma.aiSuggestionCache.deleteMany();
    await schema.prisma.aiUsage.deleteMany();
  });

  afterAll(async () => {
    await client.app.close();
  });

  async function spend(costMicroUsd: number): Promise<void> {
    await schema.prisma.aiUsage.create({
      data: {
        id: randomUUID(),
        ipHash: 'earlier',
        model: 'claude-opus-5-5',
        inputTokens: 0,
        outputTokens: 0,
        costMicroUsd,
        outcome: 'model',
        createdAt: clock.now(),
      },
    });
  }

  async function round(n: number, room: number) {
    await schema.prisma.aiUsage.deleteMany();
    await schema.prisma.aiSuggestionCache.deleteMany();
    fake.calls.length = 0;
    const spent = CAP - room * RESERVATION;
    await spend(spent);
    let reservedPeak = 0;
    fake.reply = async () => {
      const sum = await schema.prisma.aiUsage.aggregate({ _sum: { costMicroUsd: true } });
      reservedPeak = Math.max(reservedPeak, sum._sum.costMicroUsd ?? 0);
      await new Promise((resolve) => setTimeout(resolve, 300));
      return FIXTURES.good(ids);
    };
    const users = await Promise.all(Array.from({ length: n }, () => client.user()));
    const replies = await Promise.all(
      users.map((actor) =>
        client.call('POST', '/ai/bowl-suggestions', {
          actor,
          body: { targetKcal: 600, diet: ['no-seafood'], locale: 'en', exclude: [randomUUID()] },
          headers: { 'cf-connecting-ip': freshIp() },
        }),
      ),
    );
    const rows = await schema.prisma.aiUsage.findMany({ select: { outcome: true, costMicroUsd: true } });
    const granted = rows.filter((r) => r.outcome !== 'capped').length - 1;
    const result = {
      label: LABEL,
      n,
      room,
      statuses: [...new Set(replies.map((r) => r.status))],
      modelCalls: fake.calls.length,
      granted,
      capped: rows.filter((r) => r.outcome === 'capped').length,
      reservedTotalMicroUsd: spent + granted * RESERVATION,
      peakDuringCallsMicroUsd: reservedPeak,
      overCapMicroUsd: Math.max(0, spent + granted * RESERVATION - CAP),
    };
    report(`QA_ROUND ${JSON.stringify(result)}`);
    return result;
  }

  it('HTTP: 2 concurrent requests with room for 1, ten rounds', async () => {
    const results = [];
    for (let i = 0; i < 10; i++) results.push(await round(2, 1));
    for (const r of results) expect.soft(r.modelCalls).toBeLessThanOrEqual(1);
  }, 120_000);

  it('HTTP: 20 concurrent requests with room for 1, five rounds', async () => {
    const results = [];
    for (let i = 0; i < 5; i++) results.push(await round(20, 1));
    for (const r of results) expect.soft(r.modelCalls).toBeLessThanOrEqual(1);
  }, 120_000);

  it('HTTP: 20 concurrent requests with room for 3, five rounds', async () => {
    const results = [];
    for (let i = 0; i < 5; i++) results.push(await round(20, 3));
    for (const r of results) expect.soft(r.modelCalls).toBeLessThanOrEqual(3);
  }, 120_000);

  it('HTTP: 31 concurrent requests from an empty month (room for 31), three rounds', async () => {
    const results = [];
    for (let i = 0; i < 3; i++) {
      await schema.prisma.aiUsage.deleteMany();
      results.push(await round(33, 31));
    }
    for (const r of results) expect.soft(r.overCapMicroUsd).toBe(0);
  }, 120_000);

  it('sandbox A and sandbox B customers share one cache entry, and the answer names neither', async () => {
    const sandboxes = [randomUUID(), randomUUID()];
    for (const id of sandboxes)
      await schema.prisma.sandbox.create({
        data: { id, ipHash: 'qa', expiresAt: new Date(clock.ms + DAY) },
      });
    const [a, b] = await Promise.all(sandboxes.map((id) => client.user('CUSTOMER', id)));
    fake.reply = () => FIXTURES.good(ids);
    const body = { targetKcal: 600, diet: ['no-seafood'], locale: 'en' };
    const ra = await client.call('POST', '/ai/bowl-suggestions', { actor: a, body, headers: { 'cf-connecting-ip': freshIp() } });
    const rb = await client.call('POST', '/ai/bowl-suggestions', { actor: b, body, headers: { 'cf-connecting-ip': freshIp() } });
    const text = JSON.stringify([ra.body, rb.body]);
    const result = {
      label: LABEL,
      sandboxCache: true,
      statuses: [ra.status, rb.status],
      modelCalls: fake.calls.length,
      sameBody: JSON.stringify(ra.body) === JSON.stringify(rb.body),
      cacheRows: await schema.prisma.aiSuggestionCache.count(),
      bodyNamesAUserOrSandbox: [a?.userId, b?.userId, ...sandboxes].some((id) => id && text.includes(id)),
      usageRows: (await schema.prisma.aiUsage.findMany({ select: { userId: true, outcome: true } })).map((r) => `${r.userId === a?.userId ? 'A' : r.userId === b?.userId ? 'B' : r.userId}:${r.outcome}`),
    };
    report(`QA_ROUND ${JSON.stringify(result)}`);
    expect(result.modelCalls).toBe(1);
    expect(result.sameBody).toBe(true);
    expect(result.bodyNamesAUserOrSandbox).toBe(false);
  });

  it('a model reason of 159 characters and an emoji: what the customer gets, and what is paid', async () => {
    const good = JSON.parse(
      (FIXTURES.good(ids).content.find((b) => b.type === 'text') as { text: string }).text,
    ) as { suggestions: { reason: string }[] };
    good.suggestions[0]!.reason = `${'a'.repeat(159)}\u{1F957} and more`;
    fake.reply = () => {
      const m = FIXTURES.good(ids);
      const block = m.content.find((b) => b.type === 'text') as { text: string };
      block.text = JSON.stringify(good);
      return m;
    };
    const actor = await client.user();
    const r = await client.call('POST', '/ai/bowl-suggestions', {
      actor,
      body: { targetKcal: 600, diet: ['no-seafood'], locale: 'en' },
      headers: { 'cf-connecting-ip': freshIp() },
    });
    const rows = await schema.prisma.aiUsage.findMany({ select: { outcome: true, costMicroUsd: true } });
    const result = {
      label: LABEL,
      surrogate: true,
      status: r.status,
      code: (r.body as { code?: string }).code,
      modelCalls: fake.calls.length,
      usage: rows,
      cacheRows: await schema.prisma.aiSuggestionCache.count(),
    };
    report(`QA_ROUND ${JSON.stringify(result)}`);
    expect.soft(r.status).toBe(200);
  });

  it('service: 20 concurrent AiBudget.reserve with room for 1', async () => {
    await spend(CAP - RESERVATION);
    const user = await client.user();
    const got = await Promise.all(
      Array.from({ length: 20 }, () =>
        client.app.get(AiBudget).reserve(5, { userId: user.userId, ipHash: 'x' }),
      ),
    );
    const granted = got.filter((id) => id !== null).length;
    report(
      `QA_ROUND ${JSON.stringify({ label: LABEL, service: true, n: 20, room: 1, granted, overCapMicroUsd: Math.max(0, (granted - 1) * RESERVATION) })}`,
    );
    expect.soft(granted).toBe(1);
  });
});
