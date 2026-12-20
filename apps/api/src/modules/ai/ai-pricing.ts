import type { AiResponse } from './ai-client.js';

export const SUGGESTION_MODEL = 'claude-opus-5-5';

/** Design §9.3: the worst case of one call, a mid-stream refusal plus a fallback rescue. */
export const RESERVATION_MICRO_USD = 160_000;

interface Price {
  input: number;
  output: number;
}

/** Micro-USD per token, the same figure as USD per million tokens (design §9.3). */
export const MODEL_PRICES: Readonly<Record<string, Price>> = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-opus-5': { input: 5, output: 25 },
  'claude-opus-4-8': { input: 5, output: 25 },
};

const HIGHEST_PRICE: Price = {
  input: Math.max(...Object.values(MODEL_PRICES).map((price) => price.input)),
  output: Math.max(...Object.values(MODEL_PRICES).map((price) => price.output)),
};

export interface CallUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  costMicroUsd: number;
}

/**
 * Tokens and cost of one call, each attempt priced at the rates of the model that ran it
 * (`usage.iterations`), and a model missing from the table at the highest rates in it.
 */
export function usageOf(response: AiResponse): CallUsage {
  const attempts = response.usage.iterations?.length
    ? response.usage.iterations.map((attempt) => ({
        model: ('model' in attempt ? attempt.model : null) ?? response.model,
        input: attempt.input_tokens,
        output: attempt.output_tokens,
      }))
    : [
        {
          model: response.model,
          input: response.usage.input_tokens,
          output: response.usage.output_tokens,
        },
      ];
  let costMicroUsd = 0;
  for (const { model, input, output } of attempts) {
    const price = MODEL_PRICES[model] ?? HIGHEST_PRICE;
    costMicroUsd += input * price.input + output * price.output;
  }
  return {
    model: response.model,
    inputTokens: attempts.reduce((sum, attempt) => sum + attempt.input, 0),
    outputTokens: attempts.reduce((sum, attempt) => sum + attempt.output, 0),
    costMicroUsd,
  };
}
