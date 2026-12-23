import type Anthropic from '@anthropic-ai/sdk';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Clock } from '../../common/clock.js';
import { parseEnv } from '../config/config.schema.js';
import { message } from '../../../test/ai/fake-ai-client.js';
import { AI_CLIENT, type AiClient, type AiRequest } from './ai-client.js';
import { reservationFor } from './ai-pricing.js';
import { suggestionRequest, type Candidate } from './ai-prompt.js';
import { AiModule } from './ai.module.js';

const built = vi.hoisted((): Anthropic[] => []);

vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const sdk = await importOriginal<{ default: typeof Anthropic }>();
  class CountedAnthropic extends sdk.default {
    constructor(...args: ConstructorParameters<typeof sdk.default>) {
      super(...args);
      built.push(this);
    }
  }
  return { ...sdk, default: CountedAnthropic };
});

@Global()
@Module({ providers: [Clock], exports: [Clock] })
class ClockModule {}

async function aiClientOfModule(): Promise<unknown> {
  const moduleRef = await Test.createTestingModule({ imports: [ClockModule, AiModule] }).compile();
  try {
    return moduleRef.get(AI_CLIENT);
  } finally {
    await moduleRef.close();
  }
}

describe('the Anthropic client and the ambient environment', () => {
  beforeEach(() => {
    built.length = 0;
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://ambient-gateway.invalid');
    vi.stubEnv('ANTHROPIC_AUTH_TOKEN', 'ambient-dummy-token');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('with ANTHROPIC_API_KEY unset or empty and the ambient base URL and token set, the module is fallback-only and constructs no client', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', undefined);
    expect(await aiClientOfModule()).toBeNull();
    vi.stubEnv('ANTHROPIC_API_KEY', '  ');
    expect(await aiClientOfModule()).toBeNull();
    expect(built).toHaveLength(0);
  });

  it('with a key in the app’s config, builds one client with that key, the public base URL and no auth token', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key-from-app-config');
    expect(await aiClientOfModule()).not.toBeNull();
    expect(built).toHaveLength(1);
    expect(
      built.map(({ apiKey, authToken, baseURL, maxRetries }) => ({
        apiKey,
        authToken,
        baseURL,
        maxRetries,
      })),
    ).toEqual([
      {
        apiKey: 'test-key-from-app-config',
        authToken: null,
        baseURL: 'https://api.anthropic.com',
        maxRetries: 0,
      },
    ]);
  });

  it('sends the app’s key to the public API even when ANTHROPIC_CUSTOM_HEADERS names another credential, and leaves that variable as it was', async () => {
    const ambientHeaders = 'Authorization: Bearer ambient-dummy\nanthropic-beta: ambient-beta';
    vi.stubEnv('ANTHROPIC_CUSTOM_HEADERS', ambientHeaders);
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key-from-app-config');
    const sent: Request[] = [];
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
      sent.push(new Request(input, init));
      return Promise.resolve(Response.json(message({ text: '{"suggestions":[]}' })));
    });
    try {
      const client = (await aiClientOfModule()) as AiClient;
      await client.create(
        suggestionRequest(
          [
            {
              id: '00000000-0000-4000-8000-000000000001',
              nameEn: 'Rice',
              nameVi: 'Cơm',
              category: 'BASE',
              kcalPerPortion: 240,
              priceVnd: 10_000,
              maxPortions: 2,
              isAvailable: true,
              tags: [],
            },
          ],
          600,
          'en',
        ),
      );
    } finally {
      vi.unstubAllGlobals();
    }
    expect(process.env.ANTHROPIC_CUSTOM_HEADERS).toBe(ambientHeaders);
    expect(
      sent.map((request) => ({
        url: request.url,
        authorization: request.headers.get('authorization'),
        beta: request.headers.get('anthropic-beta'),
      })),
    ).toEqual([
      {
        url: 'https://api.anthropic.com/v1/messages',
        authorization: 'Bearer test-key-from-app-config',
        beta: 'server-side-fallback-2026-07-01',
      },
    ]);
    const [captured] = sent;
    const body = JSON.parse((await captured?.text()) ?? '{}') as { inference_geo?: unknown };
    expect(body.inference_geo).toBe('global');
  });
});

describe('the reservation against the body the SDK sends', () => {
  const CATEGORIES = ['BASE', 'PROTEIN', 'SAUCE', 'TOPPING', 'CRUNCH'] as const;
  const catalog: Candidate[] = Array.from({ length: 40 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    nameEn: `Ingredient ${i}`,
    nameVi: `Nguyên liệu ${i}`,
    category: CATEGORIES[i % CATEGORIES.length] ?? 'TOPPING',
    kcalPerPortion: 100,
    priceVnd: 10_000,
    maxPortions: 3,
    isAvailable: true,
    tags: [],
  }));

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('is two attempts, each reading the bytes of the system, message and schema sent plus 2,000 tokens, writing 3,000, the rescue also reading the first output, at $5 / $25', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key-from-app-config');
    const bodies: string[] = [];
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      bodies.push(await new Request(input, init).text());
      return Response.json(message({ text: '{"suggestions":[]}' }));
    });
    const request = suggestionRequest(catalog, 600, 'vi');
    const client = (await aiClientOfModule()) as AiClient;
    await client.create(request);
    const sent = JSON.parse(bodies[0] ?? '{}') as AiRequest;
    const sentBytes = [sent.system, sent.messages, sent.output_config?.format?.schema]
      .map((part) => Buffer.byteLength(JSON.stringify(part)))
      .reduce((sum, bytes) => sum + bytes, 0);
    const read = sentBytes + 2_000;
    const first = read * 5 + 3_000 * 25;
    const rescue = (read + 3_000) * 5 + 3_000 * 25;
    expect(reservationFor(request)).toBeGreaterThanOrEqual(first + rescue);
    expect(reservationFor(request)).toBeLessThan(first + rescue + 1_000);
  });
});

describe('AI_MONTHLY_BUDGET_USD', () => {
  const env = {
    DATABASE_URL: 'postgresql://poke:poke@127.0.0.1:1/poke',
    JWT_SECRET: 'x'.repeat(32),
  };

  it('is a positive number of dollars, and anything else is no budget, so the client is never called', () => {
    expect(parseEnv({ ...env, AI_MONTHLY_BUDGET_USD: '5' }).AI_MONTHLY_BUDGET_USD).toBe(5);
    expect(parseEnv({ ...env, AI_MONTHLY_BUDGET_USD: ' 0.5 ' }).AI_MONTHLY_BUDGET_USD).toBe(0.5);
    for (const value of [undefined, '', '0', '-5', 'five', 'Infinity', 'NaN'])
      expect(
        parseEnv({ ...env, AI_MONTHLY_BUDGET_USD: value }).AI_MONTHLY_BUDGET_USD,
      ).toBeUndefined();
  });
});
