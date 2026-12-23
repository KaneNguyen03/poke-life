import type { AiRequest, AiResponse } from './ai-client.js';

export const SUGGESTION_MODEL = 'claude-opus-5-5';

/** Input the API adds to what it is sent (role and format markers, structured-output instructions). */
export const API_ADDED_INPUT_TOKENS = 2_000;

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

/** The UTF-8 bytes of the system prompt, the message and the schema a request sends. */
export function sentBytes(request: AiRequest): number {
  return Buffer.byteLength(
    JSON.stringify([request.system, request.messages, request.output_config?.format?.schema]),
  );
}

/**
 * An upper bound of what one call can cost, computed for the request about to be sent (design §9.3's
 * worst case): a refused first attempt and a rescue, each writing `max_tokens` and reading at most
 * one token per UTF-8 byte sent plus `API_ADDED_INPUT_TOKENS`, the rescue also reading the first
 * attempt's output, every token at the highest rates in the table.
 */
export function reservationFor(request: AiRequest): number {
  const input = sentBytes(request) + API_ADDED_INPUT_TOKENS;
  const output = request.max_tokens;
  const attempt = (read: number) => read * HIGHEST_PRICE.input + output * HIGHEST_PRICE.output;
  return attempt(input) + attempt(input + output);
}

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
