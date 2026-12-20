import type Anthropic from '@anthropic-ai/sdk';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Clock } from '../../common/clock.js';
import { parseEnv } from '../config/config.schema.js';
import { AI_CLIENT, ANTHROPIC_BASE_URL } from './ai-client.js';
import { AiModule } from './ai.module.js';

const built = vi.hoisted((): Anthropic[] => []);

vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const sdk = await importOriginal<typeof import('@anthropic-ai/sdk')>();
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
        baseURL: ANTHROPIC_BASE_URL,
        maxRetries: 0,
      },
    ]);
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
