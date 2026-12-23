import type { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RATE_LIMIT_METADATA } from '../../src/modules/http/rate-limit.decorator.js';
import { RouteRegistry } from '../../src/modules/http/routes.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { NOTE_ID } from '../fixtures/fixture.controller.js';
import { FixtureModule } from '../fixtures/fixture.module.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { startApp } from '../setup/app.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  SEED_SANDBOX_EXPIRES_AT,
  SEED_SANDBOX_ID,
} from '../../src/modules/demo/sandbox.constants.js';
import { ACTORS, SANDBOX_1, SANDBOX_2 } from './actors.js';
import { checkAuthzMatrix, type MatrixRow } from './matrix.js';
import { CATALOG_ROWS, seedMatrixCatalog } from '../catalog/matrix-rows.js';
import { CHAT_ROWS, seedMatrixChat } from '../chat/matrix-rows.js';
import { ORDER_ROWS, seedMatrixOrders } from '../orders/matrix-rows.js';
import { PAYMENT_ROWS, seedMatrixPayments } from '../payments/matrix-rows.js';

const all = (status: number) => ({
  anon: status,
  customerA: status,
  customerB: status,
  realAdmin: status,
  sandbox1Admin: status,
  sandbox2Admin: status,
  sandbox1Customer: status,
  sandbox2Customer: status,
});

const SEED_GUEST_ID = '00000000-0000-4000-8000-000000005ee1';
const forgedSandbox = (sandboxId: string) => ({
  'x-poke-sandbox': sandboxId,
  'x-sandbox-id': sandboxId,
  'x-poke-sbx': sandboxId,
  sbx: sandboxId,
});
const scopedUser = (id: string) => ({
  route: 'GET /fixture/scoped-users/:id',
  path: `/fixture/scoped-users/${id}`,
});
const adminsOnly = (admins: {
  realAdmin: number;
  sandbox1Admin: number;
  sandbox2Admin: number;
}) => ({
  ...all(403),
  anon: 401,
  ...admins,
});

// Every route of the app × every caller (design §10). Each later PR adds rows for its routes;
// a route without a row fails this test.
const ORIGIN = 'http://localhost:5173';
const COOKIE_ROUTE = { 'x-poke-slot': 'customer', 'x-requested-with': 'poke-web', origin: ORIGIN };

const ROWS: MatrixRow[] = [
  ...CATALOG_ROWS,
  ...ORDER_ROWS,
  ...PAYMENT_ROWS,
  ...CHAT_ROWS,
  // Registration is off here, so every caller gets 403 REGISTRATION_DISABLED.
  {
    route: 'POST /auth/register',
    body: { email: 'new@example.test', password: 'fake-password-123', name: 'New' },
    expect: all(403),
  },
  {
    route: 'POST /auth/login',
    headers: { 'x-poke-slot': 'customer' },
    body: { email: 'nobody@example.test', password: 'fake-password-123' },
    expect: all(401),
  },
  // No refresh cookie: an access token never stands in for one.
  { route: 'POST /auth/refresh', headers: COOKIE_ROUTE, expect: all(401) },
  { route: 'POST /auth/logout', headers: COOKIE_ROUTE, expect: all(204) },
  { route: 'GET /me', expect: { ...all(200), anon: 401 } },
  { route: 'PATCH /me', body: { locale: 'en' }, expect: { ...all(200), anon: 401 } },
  { route: 'GET /healthz', expect: all(200) },
  { route: 'GET /readyz', expect: all(200) },
  { route: 'GET /fixture/limited', expect: all(200) },
  { route: 'POST /fixture/echo', body: { name: 'bowl', qty: 1 }, expect: all(201) },
  { route: 'GET /fixture/page', expect: all(200) },
  { route: 'GET /fixture/me', expect: { ...all(200), anon: 401 } },
  {
    route: 'GET /fixture/notes/:id',
    path: `/fixture/notes/${NOTE_ID}`,
    expect: { ...all(404), anon: 401, customerA: 200 },
  },
  {
    route: 'GET /fixture/admin',
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 200, sandbox2Admin: 200 }),
  },
  {
    ...scopedUser(ACTORS.customerA.userId),
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 404, sandbox2Admin: 404 }),
  },
  {
    ...scopedUser(ACTORS.sandbox1Customer.userId),
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 200, sandbox2Admin: 404 }),
  },
  {
    ...scopedUser(ACTORS.sandbox2Customer.userId),
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 404, sandbox2Admin: 200 }),
  },
  {
    ...scopedUser(ACTORS.customerA.userId),
    headers: forgedSandbox(SANDBOX_1),
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 404, sandbox2Admin: 404 }),
  },
  {
    ...scopedUser(ACTORS.sandbox1Customer.userId),
    headers: forgedSandbox(SANDBOX_1),
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 200, sandbox2Admin: 404 }),
  },
  {
    ...scopedUser(ACTORS.sandbox2Customer.userId),
    headers: forgedSandbox(SANDBOX_2),
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 404, sandbox2Admin: 200 }),
  },
  {
    ...scopedUser(SEED_GUEST_ID),
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 200, sandbox2Admin: 200 }),
  },
  { route: 'POST /demo/sandboxes', expect: all(201) },
  {
    route: 'POST /demo/sandboxes/current/admin-session',
    expect: { ...all(403), anon: 401, sandbox1Customer: 204, sandbox2Customer: 204 },
  },
  {
    route: 'GET /admin/stats',
    path: '/admin/stats?from=2026-12-01&to=2026-12-31',
    expect: adminsOnly({ realAdmin: 200, sandbox1Admin: 200, sandbox2Admin: 200 }),
  },
  {
    route: 'POST /fixture/catalog',
    expect: { ...all(403), anon: 401, realAdmin: 201 },
  },
  {
    route: 'POST /ai/bowl-suggestions',
    body: { targetKcal: 600, locale: 'en' },
    expect: { ...all(200), anon: 401 },
  },
];

const NOT_WRITES: Record<string, { limit: string; why: string }> = {
  'POST /auth/register': { limit: 'signIn', why: 'design §6.1: sign-in and register, per IP' },
  'POST /auth/login': { limit: 'signIn', why: 'design §6.1: sign-in and register, per IP' },
  'POST /demo/sandboxes': { limit: 'sandboxCreate', why: 'design §6.1: 5 per hour per IP' },
  'POST /auth/refresh': {
    limit: 'none',
    why: 'cookie route with no access token, so no user to count; rotation and reuse detection bound it (§6.2)',
  },
  'POST /auth/logout': {
    limit: 'none',
    why: 'cookie route with no access token; it only revokes the caller’s own family',
  },
  'POST /bowls/quote': {
    limit: 'none',
    why: 'changes nothing: a POST only to carry the selection',
  },
  'POST /ai/bowl-suggestions': {
    limit: 'none',
    why: 'design §9.4: the ai module counts its own four limits, before the cache',
  },
  'POST /fixture/echo': { limit: 'none', why: 'a test fixture, not served by the API' },
  'POST /fixture/catalog': { limit: 'none', why: 'a test fixture, not served by the API' },
};

describe('authorization matrix', () => {
  const schema = useTestSchema();
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    await seedMatrixCatalog(schema.prisma);
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    await schema.prisma.sandbox.createMany({
      data: [
        { id: SANDBOX_1, ipHash: 'test', expiresAt: tomorrow },
        { id: SANDBOX_2, ipHash: 'test', expiresAt: tomorrow },
        { id: SEED_SANDBOX_ID, ipHash: 'seed', expiresAt: SEED_SANDBOX_EXPIRES_AT },
      ],
    });
    // Every caller is a user in this file's schema, so routes that load the caller find them.
    for (const [name, actor] of Object.entries(ACTORS))
      await schema.prisma.user.create({
        data: {
          id: actor.userId,
          email: `${name.toLowerCase()}@example.test`,
          name,
          role: actor.role,
          sandboxId: actor.sandboxId,
          passwordHash: 'not-a-real-hash',
        },
      });
    await schema.prisma.user.create({
      data: {
        id: SEED_GUEST_ID,
        email: 'seed-guest@sandbox.invalid',
        name: 'Seed guest',
        sandboxId: SEED_SANDBOX_ID,
        passwordHash: 'not-a-real-hash',
      },
    });
    await seedMatrixOrders(schema.prisma, SEED_GUEST_ID);
    await seedMatrixPayments(schema.prisma);
    await seedMatrixChat(schema.prisma, SEED_GUEST_ID);
    ({ app, baseUrl } = await startApp({
      imports: [AppModule, FixtureModule],
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], REGISTRATION_ENABLED: false, WEB_ORIGINS: [ORIGIN] },
      overrides: [{ provide: PrismaService, useValue: schema.prisma }],
    }));
    // The first database connection can take longer than /readyz's 1 s budget while other test
    // files migrate their schemas. Open it before the matrix runs: this test is about who may
    // call a route, not about latency.
    for (let i = 0; i < 20; i++) {
      if ((await fetch(`${baseUrl}/readyz`)).ok) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('every route answers every caller as its policy says', async () => {
    expect(await checkAuthzMatrix(app, baseUrl, ROWS)).toEqual([]);
  });

  it('gives every route that changes state the writes limit, apart from the named exceptions', () => {
    const reflector = app.get(Reflector);
    const changing = app
      .get(RouteRegistry)
      .routes()
      .filter((route) => route.method !== 'GET')
      .map((route) => {
        const handler = (route.controller.prototype as Record<string, unknown>)[route.methodName];
        const limit: unknown =
          typeof handler === 'function'
            ? reflector.getAllAndOverride(RATE_LIMIT_METADATA, [handler, route.controller])
            : undefined;
        return { route: `${route.method} ${route.path}`, limit: limit ?? 'none' };
      });
    const expected = changing.map(({ route }) => ({
      route,
      limit: NOT_WRITES[route]?.limit ?? 'writes',
    }));
    expect(changing).toEqual(expected);
    const routes = changing.map(({ route }) => route);
    expect(Object.keys(NOT_WRITES).filter((route) => !routes.includes(route))).toEqual([]);
  });
});
