import { Global, Module, type INestApplication, type ModuleMetadata } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { ACTOR_RESOLVER } from '../../src/common/actor.js';
import { AI_CLIENT } from '../../src/modules/ai/ai-client.js';
import { AppConfig } from '../../src/modules/config/app-config.js';
import { parseEnv, type Env } from '../../src/modules/config/config.schema.js';

export interface StartAppOptions {
  /** Modules to boot instead of `AppModule`, for example the HTTP module and a fixture. */
  imports?: ModuleMetadata['imports'];
  /** Variables that override the environment, already parsed. */
  env?: Partial<Env>;
  /**
   * Providers to replace, for example `PrismaService` with a test schema's client, or the clock.
   * `AI_CLIENT` is `null` (fallback-only) unless given, so no test reaches a model.
   */
  overrides?: { provide: unknown; useValue: unknown }[];
}

/**
 * For tests that boot the HTTP module without the auth module: every caller is anonymous. The real
 * app has no such module; `AccessTokensModule` provides the resolver.
 */
@Global()
@Module({
  providers: [{ provide: ACTOR_RESOLVER, useValue: { resolve: () => null } }],
  exports: [ACTOR_RESOLVER],
})
export class AnonymousActorsModule {}

/** Boots the app on a random loopback port. The environment must already be valid. */
export async function startApp(
  options: StartAppOptions = {},
): Promise<{ app: INestApplication; baseUrl: string }> {
  let builder = Test.createTestingModule({ imports: options.imports ?? [AppModule] });
  if (options.env)
    builder = builder
      .overrideProvider(AppConfig)
      .useValue(new AppConfig({ ...parseEnv(process.env), ...options.env }));
  const overrides = [...(options.overrides ?? [])];
  if (!overrides.some(({ provide }) => provide === AI_CLIENT))
    overrides.push({ provide: AI_CLIENT, useValue: null });
  for (const { provide, useValue } of overrides)
    builder = builder.overrideProvider(provide).useValue(useValue);
  const moduleRef = await builder.compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.listen(0, '127.0.0.1');
  return { app, baseUrl: `${await app.getUrl()}/api/v1` };
}
