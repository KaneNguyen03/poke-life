import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { seed } from '../../prisma/seed/seed.js';
import { Clock } from '../../src/common/clock.js';
import { runSmoke } from '../../src/modules/ai/smoke.js';
import { AppConfig } from '../../src/modules/config/app-config.js';
import { parseEnv } from '../../src/modules/config/config.schema.js';
import type { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { FAKE_PASSWORD } from '../orders/orders-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import { attempt, FakeAiClient, FIXTURES, goodBowls, message, type Ids } from './fake-ai-client.js';

const out = (line: string) => {
  if (process.env.QA_OUT) appendFileSync(process.env.QA_OUT, `${line}\n`);
};

describe('QA: the ai:smoke report, fake client', () => {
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

  beforeAll(async () => {
    await seed(schema.prisma, { profile: 'dev', devAccountPassword: FAKE_PASSWORD });
    const rows = await schema.prisma.ingredient.findMany({ select: { id: true, slug: true } });
    ids = Object.fromEntries(rows.map((row) => [row.slug, row.id]));
  });

  it('a refusal rescued at another price', async () => {
    fake.reply = () =>
      message({
        text: goodBowls(ids),
        model: 'claude-opus-5',
        iterations: [
          attempt('message', 'claude-opus-5-5', 1_640, 300),
          attempt('fallback_message', 'claude-opus-5', 1_640, 1_200),
        ],
      });
    const { report, checks } = await run();
    out(`REPORT rescued ${JSON.stringify(report)}`);
    out(`CALLS ${fake.calls.length}`);
    expect(Object.values(checks).every(Boolean)).toBe(true);
  });

  it('a geo 400', async () => {
    await schema.prisma.aiSuggestionCache.deleteMany();
    await schema.prisma.aiUsage.deleteMany();
    fake.reply = () => FIXTURES.geoRefused();
    const { report } = await run();
    out(`REPORT geo ${JSON.stringify(report)}`);
  });
});
