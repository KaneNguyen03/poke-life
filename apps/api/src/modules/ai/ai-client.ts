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

export class AnthropicAiClient implements AiClient {
  private readonly sdk: Anthropic;

  constructor(apiKey: string) {
    this.sdk = new Anthropic({
      apiKey,
      authToken: null,
      baseURL: ANTHROPIC_BASE_URL,
      webhookKey: null,
      logLevel: 'warn',
      maxRetries: 0,
      timeout: MODEL_TIMEOUT_MS,
    });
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
