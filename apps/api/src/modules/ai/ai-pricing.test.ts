import { describe, expect, it } from 'vitest';
import { attempt, FIXTURES, message } from '../../../test/ai/fake-ai-client.js';
import { usageOf } from './ai-pricing.js';

describe('usageOf', () => {
  it('prices a call served by claude-opus-5-5 at $4 / $20 per million tokens', () => {
    expect(usageOf(message({ input: 2_500, output: 1_200 }))).toEqual({
      model: 'claude-opus-5-5',
      inputTokens: 2_500,
      outputTokens: 1_200,
      costMicroUsd: 34_000,
    });
  });

  it('prices the fallback-served fixture at the fallback model’s $5 / $25, not at claude-opus-5-5’s rates', () => {
    expect(usageOf(FIXTURES.fallbackServed({}))).toEqual({
      model: 'claude-opus-5',
      inputTokens: 2_500,
      outputTokens: 1_200,
      costMicroUsd: 42_500,
    });
  });

  it('prices each attempt at its own model: a mid-stream refusal plus a rescue stays within the $0.16 reservation', () => {
    const rescued = message({
      model: 'claude-opus-5',
      iterations: [
        attempt('message', 'claude-opus-5-5', 2_500, 3_000),
        attempt('fallback_message', 'claude-opus-5', 2_500, 3_000),
      ],
    });
    expect(usageOf(rescued)).toEqual({
      model: 'claude-opus-5',
      inputTokens: 5_000,
      outputTokens: 6_000,
      costMicroUsd: 157_500,
    });
  });

  it('prices an attempt that names no model at the served model, and an unknown model at the highest rates', () => {
    const unnamed = message({
      iterations: [
        {
          type: 'message',
          model: null,
          input_tokens: 1_000,
          output_tokens: 100,
          cache_creation: null,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
        },
      ],
    });
    expect(usageOf(unnamed).costMicroUsd).toBe(1_000 * 4 + 100 * 20);
    expect(
      usageOf(message({ model: 'claude-opus-9', input: 1_000, output: 100 })).costMicroUsd,
    ).toBe(1_000 * 5 + 100 * 25);
  });

  it('falls back to the top-level usage when a response has no iterations', () => {
    expect(usageOf(message({ input: 100, output: 10, iterations: [] })).costMicroUsd).toBe(
      100 * 4 + 10 * 20,
    );
  });
});
