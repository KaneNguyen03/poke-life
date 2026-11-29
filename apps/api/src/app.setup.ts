import type { INestApplication } from '@nestjs/common';

export const API_PREFIX = 'api/v1';

/** Settings shared by the real server and the tests, so both serve the same routes. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(API_PREFIX);
  app.enableShutdownHooks();
  return app;
}
