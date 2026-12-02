import type { INestApplication } from '@nestjs/common';
import { CSRF_HEADER, IDEMPOTENCY_KEY_HEADER, SLOT_HEADER } from '@poke-life/contracts';
import { AppConfig } from './modules/config/app-config.js';
import { UNPREFIXED_ROUTES } from './openapi/openapi.routes.js';

export const API_PREFIX = 'api/v1';
export const CORS_METHODS = ['GET', 'HEAD', 'POST', 'PATCH'];
export const CORS_ALLOWED_HEADERS = [
  'authorization',
  'content-type',
  SLOT_HEADER,
  CSRF_HEADER,
  IDEMPOTENCY_KEY_HEADER,
];

/** Settings shared by the real server and the tests, so both serve the same routes. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(API_PREFIX, { exclude: UNPREFIXED_ROUTES });
  app.enableCors({
    origin: [...app.get(AppConfig, { strict: false }).env.WEB_ORIGINS],
    credentials: true,
    methods: CORS_METHODS,
    allowedHeaders: CORS_ALLOWED_HEADERS,
    maxAge: 600,
  });
  app.enableShutdownHooks();
  return app;
}
