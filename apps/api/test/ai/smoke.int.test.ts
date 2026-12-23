import { randomUUID } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { seed } from '../../prisma/seed/seed.js';
import { Clock } from '../../src/common/clock.js';
import { runSmoke } from '../../src/modules/ai/smoke.js';
import { AppConfig } from '../../src/modules/config/app-config.js';
import { parseEnv } from '../../src/modules/config/config.schema.js';
import type { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { FAKE_PASSWORD } from '../orders/orders-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import { attempt, FakeAiClient, FIXTURES, goodBowls, message, type Ids } from './fake-ai-client.js';

describe('ai:smoke, run with the fake client', () => {
  const schema = useTestSchema();
  const fake = new FakeAiClient();
  let ids: Ids;

  const run = () =>
    runSmoke(
      schema.prisma as unknown as PrismaService,
      new AppConfig({ ...parseEnv(process.env), AI_MONTHLY_BUDGET_USD: 5 }),
      fake,
      new Clock(),
    );

  const smoke = async () => {
    const { checks } = await run();
    return Object.entries(checks)
      .filter(([, ok]) => !ok)
      .map(([name]) => name);
  };

  const rescued = () =>
    message({
      text: goodBowls(ids),
      model: 'claude-opus-5',
      iterations: [
        attempt('message', 'claude-opus-5-5', 2_500, 300),
        attempt('fallback_message', 'claude-opus-5', 2_500, 1_200),
      ],
    });

  beforeAll(async () => {
    await seed(schema.prisma, { profile: 'dev', devAccountPassword: FAKE_PASSWORD });
    const rows = await schema.prisma.ingredient.findMany({ select: { id: true, slug: true } });
    ids = Object.fromEntries(rows.map((row) => [row.slug, row.id]));
  });

  afterEach(async () => {
    fake.calls.length = 0;
    await schema.prisma.aiSuggestionCache.deleteMany();
    await schema.prisma.aiUsage.deleteMany();
  });

  it('passes a refusal rescued at another price, each attempt priced at its own model', async () => {
    fake.reply = rescued;
    expect(await smoke()).toEqual([]);
    expect(fake.calls).toHaveLength(1);
  });

  it('checks the row of its own call, whatever another writer adds meanwhile', async () => {
    fake.reply = async () => {
      await schema.prisma.aiUsage.create({
        data: {
          id: randomUUID(),
          ipHash: 'another writer',
          model: 'claude-opus-5-5',
          inputTokens: 1,
          outputTokens: 1,
          costMicroUsd: 999_999,
          outcome: 'model',
          createdAt: new Date(Date.now() + 60_000),
        },
      });
      return rescued();
    };
    expect(await smoke()).toEqual([]);
  });

  it('fails, naming the check, when the answer came from the cache without a call', async () => {
    fake.reply = rescued;
    expect(await smoke()).toEqual([]);
    fake.reply = () => new Error('the model must not be called on a cache hit');
    expect(await smoke()).toContain('calledTheModelOnce');
  });

  it('reports a 400 about inference_geo as the workspace refusing global inference', async () => {
    fake.reply = () => FIXTURES.geoRefused();
    const { report } = await run();
    expect(report.failure).toEqual({
      name: 'BadRequestError',
      status: 400,
      geoRefused: true,
      meaning: expect.stringContaining('allows only US inference') as unknown,
    });
  });
});
