import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { sessionResponseSchema } from '@poke-life/contracts';
import { argon2id, hash } from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp } from '../test/setup/app.js';
import { useTestSchema } from '../test/setup/test-schema.js';
import { PrismaService } from './modules/prisma/prisma.service.js';

const PASSWORD = 'fake-password-123';
const WEB_ORIGIN = 'https://poke.example.test';
const OTHER_WEB_ORIGIN = 'http://localhost:5173';
const REQUESTED_HEADERS =
  'authorization, content-type, x-poke-slot, x-requested-with, idempotency-key';

describe('CORS', () => {
  const schema = useTestSchema();
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    await schema.prisma.user.create({
      data: {
        id: randomUUID(),
        email: 'cors-customer@example.test',
        name: 'CORS customer',
        role: 'CUSTOMER',
        passwordHash: await hash(PASSWORD, { type: argon2id }),
      },
    });
    ({ app, baseUrl } = await startApp({
      env: { WEB_ORIGINS: [WEB_ORIGIN, OTHER_WEB_ORIGIN] },
      overrides: [{ provide: PrismaService, useValue: schema.prisma }],
    }));
  });

  afterAll(async () => {
    await app.close();
  });

  const preflight = (origin: string, method: string) =>
    fetch(`${baseUrl}/auth/refresh`, {
      method: 'OPTIONS',
      headers: {
        origin,
        'access-control-request-method': method,
        'access-control-request-headers': REQUESTED_HEADERS,
      },
    });

  const listed = (response: Response, header: string) =>
    (response.headers.get(header) ?? '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);

  it('allows each configured web origin exactly, with credentials, the auth headers and the methods the web sends [v1:M4]', async () => {
    for (const origin of [WEB_ORIGIN, OTHER_WEB_ORIGIN])
      for (const method of ['POST', 'PATCH']) {
        const response = await preflight(origin, method);
        expect(response.status).toBe(204);
        expect(response.headers.get('access-control-allow-origin')).toBe(origin);
        expect(response.headers.get('access-control-allow-credentials')).toBe('true');
        expect(listed(response, 'access-control-allow-methods')).toContain(method.toLowerCase());
        expect(listed(response, 'access-control-allow-headers')).toEqual(
          expect.arrayContaining(REQUESTED_HEADERS.split(', ')),
        );
      }

    const login = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: {
        origin: WEB_ORIGIN,
        'content-type': 'application/json',
        'x-poke-slot': 'customer',
      },
      body: JSON.stringify({ email: 'cors-customer@example.test', password: PASSWORD }),
    });
    expect(login.status).toBe(200);
    const cookie = login.headers.getSetCookie()[0]?.split(';')[0] ?? '';

    const refresh = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        origin: WEB_ORIGIN,
        cookie,
        'x-poke-slot': 'customer',
        'x-requested-with': 'poke-web',
      },
    });
    expect(refresh.status).toBe(200);
    expect(refresh.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
    expect(refresh.headers.get('access-control-allow-credentials')).toBe('true');
    expect(sessionResponseSchema.parse(await refresh.json()).user.email).toBe(
      'cors-customer@example.test',
    );
  });

  it.each([
    'https://poke.example.test.evil.test',
    'https://poke.example.tes',
    'https://evil-poke.example.test',
    'https://xpoke.example.test',
    'http://poke.example.test',
    'https://poke.example.test:8443',
    'http://localhost:51730',
  ])('refuses the look-alike origin %s', async (origin) => {
    const response = await preflight(origin, 'POST');
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });
});
