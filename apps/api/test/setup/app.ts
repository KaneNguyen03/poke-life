import type { INestApplication, ModuleMetadata } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { ACTOR_RESOLVER, type ActorResolver } from '../../src/common/actor.js';
import { AppConfig } from '../../src/modules/config/app-config.js';
import { parseEnv, type Env } from '../../src/modules/config/config.schema.js';

export interface StartAppOptions {
  /** Modules to boot instead of `AppModule`, for example the HTTP module and a fixture. */
  imports?: ModuleMetadata['imports'];
  /** Variables that override the environment, already parsed. */
  env?: Partial<Env>;
  /** Replaces the anonymous resolver, for example with the test actors. */
  actorResolver?: ActorResolver;
}

/** Boots the app on a random loopback port. The environment must already be valid. */
export async function startApp(
  options: StartAppOptions = {},
): Promise<{ app: INestApplication; baseUrl: string }> {
  let builder = Test.createTestingModule({ imports: options.imports ?? [AppModule] });
  if (options.env)
    builder = builder
      .overrideProvider(AppConfig)
      .useValue(new AppConfig({ ...parseEnv(process.env), ...options.env }));
  if (options.actorResolver)
    builder = builder.overrideProvider(ACTOR_RESOLVER).useValue(options.actorResolver);
  const moduleRef = await builder.compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.listen(0, '127.0.0.1');
  return { app, baseUrl: `${await app.getUrl()}/api/v1` };
}
