import { APIConnectionTimeoutError, BadRequestError, InternalServerError } from '@anthropic-ai/sdk';
import type { AiClient, AiRequest, AiResponse } from '../../src/modules/ai/ai-client.js';

export type Reply = AiResponse | Error | Promise<AiResponse>;

/** Replays a fixture per call and records every request (design §9.5). Never reaches a network. */
export class FakeAiClient implements AiClient {
  readonly calls: AiRequest[] = [];
  reply: (request: AiRequest) => Reply = () => new Error('No fixture set for this call');

  async create(request: AiRequest): Promise<AiResponse> {
    this.calls.push(request);
    const reply = this.reply(request);
    if (reply instanceof Error) throw reply;
    return reply;
  }
}

type Iteration = NonNullable<AiResponse['usage']['iterations']>[number];

export function attempt(
  type: 'message' | 'fallback_message',
  model: string,
  input: number,
  output: number,
): Iteration {
  return {
    type,
    model,
    input_tokens: input,
    output_tokens: output,
    cache_creation: null,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
  };
}

export function message(options: {
  text?: string;
  stopReason?: AiResponse['stop_reason'];
  model?: string;
  input?: number;
  output?: number;
  iterations?: Iteration[];
}): AiResponse {
  const model = options.model ?? 'claude-opus-5-5';
  const input = options.input ?? 2_500;
  const output = options.output ?? 1_200;
  const stopReason = options.stopReason ?? 'end_turn';
  return {
    id: 'msg_fixture',
    type: 'message',
    role: 'assistant',
    model,
    container: null,
    context_management: null,
    diagnostics: null,
    content: [
      { type: 'thinking', thinking: '', signature: 'fixture' },
      ...(options.text === undefined
        ? []
        : [{ type: 'text' as const, text: options.text, citations: null }]),
    ],
    stop_reason: stopReason,
    stop_sequence: null,
    stop_details:
      stopReason === 'refusal'
        ? {
            type: 'refusal',
            category: null,
            explanation: null,
            fallback_credit_token: null,
            fallback_has_prefill_claim: null,
            recommended_model: null,
          }
        : null,
    usage: {
      input_tokens: input,
      output_tokens: output,
      iterations: options.iterations ?? [attempt('message', model, input, output)],
      cache_creation: null,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
      fallback_credit: null,
      inference_geo: null,
      output_tokens_details: null,
      server_tool_use: null,
      service_tier: 'standard',
      speed: 'standard',
    },
  };
}

/**
 * The most a request can cost if every UTF-8 byte sent were a token: a refused first attempt and a
 * rescue on `claude-opus-5` ($5 / $25), each writing `max_tokens`, the rescue also reading the first.
 */
export function worstCase(request: AiRequest): AiResponse {
  const sent = Buffer.byteLength(
    JSON.stringify([request.system, request.messages, request.output_config?.format?.schema]),
  );
  const out = request.max_tokens;
  return message({
    stopReason: 'refusal',
    model: 'claude-opus-5',
    iterations: [
      attempt('message', 'claude-opus-5', sent, out),
      attempt('fallback_message', 'claude-opus-5', sent + out, out),
    ],
  });
}

export type Ids = Record<string, string>;

const item = (ids: Ids, slug: string, portions: number) => ({
  ingredientId: ids[slug] ?? slug,
  portions,
});

const suggestions = (
  bowls: { name: string; items: { ingredientId: string; portions: number }[] }[],
) =>
  JSON.stringify({
    suggestions: bowls.map((bowl) => ({ ...bowl, reason: `Why ${bowl.name}.` })),
  });

/** Bowls of 565 and 598 kcal, both on a 600 kcal target, from the seed catalog without seafood. */
export const goodBowls = (ids: Ids) =>
  suggestions([
    {
      name: 'Tofu and brown rice',
      items: [
        item(ids, 'brown-rice', 1),
        item(ids, 'tofu', 2),
        item(ids, 'shoyu', 1),
        item(ids, 'edamame', 1),
      ],
    },
    {
      name: 'Teriyaki chicken',
      items: [
        item(ids, 'rice', 1),
        item(ids, 'teriyaki-chicken', 1),
        item(ids, 'spicy-mayo', 1),
        item(ids, 'cucumber', 1),
        item(ids, 'sesame', 1),
      ],
    },
  ]);

/** The design §9.5 fixtures, against the seed catalog and a 600 kcal target without seafood. */
export const FIXTURES = {
  good: (ids: Ids) => message({ text: goodBowls(ids) }),
  offTarget: (ids: Ids) =>
    message({
      text: suggestions([
        {
          name: 'Light tofu',
          items: [
            item(ids, 'brown-rice', 1),
            item(ids, 'tofu', 1),
            item(ids, 'shoyu', 1),
            item(ids, 'avocado', 1),
          ],
        },
      ]),
    }),
  ruleBreaking: (ids: Ids) =>
    message({
      text: suggestions([
        {
          name: 'Two bases',
          items: [
            item(ids, 'rice', 1),
            item(ids, 'brown-rice', 1),
            item(ids, 'tofu', 1),
            item(ids, 'shoyu', 1),
          ],
        },
      ]),
    }),
  refusal: () => message({ stopReason: 'refusal', output: 0 }),
  maxTokens: (ids: Ids) =>
    message({ stopReason: 'max_tokens', output: 3_000, text: goodBowls(ids) }),
  timeout: () => new APIConnectionTimeoutError(),
  overloaded: () =>
    new InternalServerError(
      529,
      { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } },
      'Overloaded',
      new Headers(),
    ),
  geoRefused: () =>
    new BadRequestError(
      400,
      {
        type: 'error',
        error: {
          type: 'invalid_request_error',
          message: 'inference_geo "global" is not allowed for this workspace',
        },
      },
      'inference_geo "global" is not allowed for this workspace',
      new Headers(),
    ),
  malformed: () => message({ text: 'Here are three bowls you will love: tofu, rice and shoyu.' }),
  notACandidate: (ids: Ids) =>
    message({
      text: suggestions([
        {
          name: 'Salmon',
          items: [
            item(ids, 'rice', 1),
            item(ids, 'salmon', 1),
            item(ids, 'shoyu', 1),
            item(ids, 'edamame', 1),
          ],
        },
      ]),
    }),
  fallbackServed: (ids: Ids) =>
    message({
      text: goodBowls(ids),
      model: 'claude-opus-5',
      iterations: [attempt('fallback_message', 'claude-opus-5', 2_500, 1_200)],
    }),
} satisfies Record<string, (ids: Ids) => Reply>;
