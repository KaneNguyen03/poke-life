import Anthropic from '@anthropic-ai/sdk';
import { AppConfig } from '../config/app-config.js';

export type AiRequest = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
export type AiResponse = Anthropic.Beta.Messages.BetaMessage;

/** The one model call of the `ai` module (design §9.5); CI binds `FakeAiClient` instead. */
export interface AiClient {
  create(request: AiRequest): Promise<AiResponse>;
}

export const AI_CLIENT = Symbol('AI_CLIENT');

export const ANTHROPIC_BASE_URL = 'https://api.anthropic.com';
export const MODEL_TIMEOUT_MS = 60_000;

/** A failure the API answered with a status code is not billed; a timeout or a lost connection may be. */
export function isUnbilledFailure(error: unknown): boolean {
  return error instanceof Anthropic.APIError && error.status !== undefined;
}

function withoutAmbientHeaders<T>(build: () => T): T {
  // @anthropic-ai/sdk 1.23.0 merges ANTHROPIC_CUSTOM_HEADERS into every request, after the key: https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/client.ts
  const ambient = process.env.ANTHROPIC_CUSTOM_HEADERS;
  delete process.env.ANTHROPIC_CUSTOM_HEADERS;
  try {
    return build();
  } finally {
    if (ambient !== undefined) process.env.ANTHROPIC_CUSTOM_HEADERS = ambient;
  }
}

export class AnthropicAiClient implements AiClient {
  private readonly sdk: Anthropic;

  constructor(apiKey: string) {
    this.sdk = withoutAmbientHeaders(
      () =>
        new Anthropic({
          apiKey,
          authToken: null,
          baseURL: ANTHROPIC_BASE_URL,
          webhookKey: null,
          logLevel: 'warn',
          openTelemetry: false,
          maxRetries: 0,
          timeout: MODEL_TIMEOUT_MS,
        }),
    );
  }

  create(request: AiRequest): Promise<AiResponse> {
    return this.sdk.beta.messages.create(request);
  }
}

/** No key in the app's own config, no client: the module then serves the solver only. */
export const aiClientProvider = {
  provide: AI_CLIENT,
  inject: [AppConfig],
  useFactory: (config: AppConfig): AiClient | null =>
    config.env.ANTHROPIC_API_KEY ? new AnthropicAiClient(config.env.ANTHROPIC_API_KEY) : null,
};
