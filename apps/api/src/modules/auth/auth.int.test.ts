import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { problemSchema, sessionResponseSchema, type Slot } from '@poke-life/contracts';
import { argon2id, hash } from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp } from '../../../test/setup/app.js';
import { useTestSchema } from '../../../test/setup/test-schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashRefreshToken } from './auth.service.js';
import { Clock } from './clock.js';

// Plainly fake credentials for this file's own schema.
const PASSWORD = 'fake-password-123';
const ORIGIN = 'http://localhost:5173';
const COOKIE = { customer: 'poke_rt_customer', admin: 'poke_rt_admin' } as const;

/** A clock the tests move forward, to step past the 10 s race grace without waiting. */
class TestClock extends Clock {
  offsetMs = 0;
  override now(): Date {
    return new Date(Date.now() + this.offsetMs);
  }
}

/** One browser: the cookies the API set, as curl's cookie jar would hold them. */
class Jar {
  readonly cookies = new Map<string, string>();
  /** Names of the cookies the last response set or cleared. */
  lastSet: string[] = [];

  take(response: Response): void {
    this.lastSet = [];
    for (const line of response.headers.getSetCookie()) {
      const [pair = ''] = line.split(';');
      const name = pair.slice(0, pair.indexOf('='));
      const value = pair.slice(pair.indexOf('=') + 1);
      this.lastSet.push(name);
      if (line.includes('Max-Age=0')) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  header(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }
}

describe('auth: session slots and refresh rotation', () => {
  const schema = useTestSchema();
  const clock = new TestClock();
  let app: INestApplication;
  let baseUrl: string;
  let ip = 0;

  const users = {
    customerA: { id: randomUUID(), email: 'customer-a@example.test', role: 'CUSTOMER' },
    customerB: { id: randomUUID(), email: 'customer-b@example.test', role: 'CUSTOMER' },
    admin: { id: randomUUID(), email: 'admin@example.test', role: 'ADMIN' },
  } as const;

  beforeAll(async () => {
    const passwordHash = await hash(PASSWORD, { type: argon2id });
    for (const user of Object.values(users))
      await schema.prisma.user.create({ data: { ...user, name: user.email, passwordHash } });
    ({ app, baseUrl } = await startApp({
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], REGISTRATION_ENABLED: true, WEB_ORIGINS: [ORIGIN] },
      overrides: [
        { provide: PrismaService, useValue: schema.prisma },
        { provide: Clock, useValue: clock },
      ],
    }));
  });

  afterAll(async () => {
    await app.close();
  });

  /** Each request comes from its own client IP, so the sign-in limit stays out of the way. */
  const post = (path: string, headers: Record<string, string>, body?: unknown) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'cf-connecting-ip': `203.0.113.${(ip++ % 250) + 1}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  async function login(jar: Jar, slot: Slot, email: string): Promise<string> {
    const response = await post(
      '/auth/login',
      { 'x-poke-slot': slot },
      { email, password: PASSWORD },
    );
    expect(response.status).toBe(200);
    jar.take(response);
    return sessionResponseSchema.parse(await response.json()).accessToken;
  }

  /** Refresh with the jar's cookies, or with one cookie value given explicitly. */
  async function refresh(jar: Jar, slot: Slot, cookie?: string): Promise<Response> {
    const response = await post('/auth/refresh', {
      'x-poke-slot': slot,
      'x-requested-with': 'poke-web',
      origin: ORIGIN,
      cookie: cookie === undefined ? jar.header() : `${COOKIE[slot]}=${cookie}`,
    });
    jar.take(response);
    return response;
  }

  const codeOf = async (response: Response) => problemSchema.parse(await response.json()).code;

  const me = (token: string) =>
    fetch(`${baseUrl}/me`, { headers: { authorization: `Bearer ${token}` } }).then(
      (r) => r.json() as Promise<{ email: string }>,
    );

  it('sets the slot cookie with its flags and stores only the hash of the refresh token', async () => {
    const response = await post(
      '/auth/login',
      { 'x-poke-slot': 'customer' },
      { email: users.customerA.email, password: PASSWORD },
    );
    expect(response.status).toBe(200);
    const [cookie, ...others] = response.headers.getSetCookie();
    expect(others).toEqual([]);
    expect(cookie).toMatch(
      /^poke_rt_customer=[\w-]{43}; Path=\/api\/v1\/auth; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$/,
    );
    const token = cookie?.split(';')[0]?.split('=')[1] ?? '';
    const rows = await schema.prisma.refreshToken.findMany({
      where: { userId: users.customerA.id },
    });
    expect(rows.map((row) => row.tokenHash)).toContain(hashRefreshToken(token));
    expect(rows.map((row) => row.tokenHash)).not.toContain(token);
    const body = sessionResponseSchema.parse(await response.json());
    expect(await me(body.accessToken)).toMatchObject({ email: users.customerA.email });
  });

  it('two concurrent refreshes with one cookie give 200 and 409 REFRESH_RACE, and the family stays valid', async () => {
    const jar = new Jar();
    await login(jar, 'customer', users.customerA.email);
    const cookie = jar.cookies.get(COOKIE.customer);
    const responses = await Promise.all([
      refresh(new Jar(), 'customer', cookie),
      refresh(new Jar(), 'customer', cookie),
    ]);
    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    const winner = responses.find((r) => r.status === 200);
    const loser = responses.find((r) => r.status === 409);
    expect(loser && (await codeOf(loser))).toBe('REFRESH_RACE');
    // The loser does not clear the cookie: the winner's response carries the new one.
    expect(loser?.headers.getSetCookie()).toEqual([]);
    const next = winner?.headers.getSetCookie()[0]?.split(';')[0]?.split('=')[1];
    expect((await refresh(new Jar(), 'customer', next)).status).toBe(200);
  });

  it('the old token presented after 11 s gives 401 REFRESH_REUSED and revokes the family', async () => {
    const jar = new Jar();
    await login(jar, 'customer', users.customerA.email);
    const first = jar.cookies.get(COOKIE.customer) ?? '';
    expect((await refresh(jar, 'customer')).status).toBe(200);
    const second = jar.cookies.get(COOKIE.customer) ?? '';

    clock.offsetMs += 9_000;
    expect(await codeOf(await refresh(new Jar(), 'customer', first))).toBe('REFRESH_RACE');
    clock.offsetMs += 2_000;
    const reused = await refresh(new Jar(), 'customer', first);
    expect(reused.status).toBe(401);
    expect(await codeOf(reused)).toBe('REFRESH_REUSED');

    // The whole family is revoked: the newest token no longer works either.
    expect(await codeOf(await refresh(new Jar(), 'customer', second))).toBe('REFRESH_REUSED');
    const family = await schema.prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashRefreshToken(first) },
    });
    const rows = await schema.prisma.refreshToken.findMany({
      where: { familyId: family.familyId },
    });
    expect(rows.length).toBe(2);
    expect(rows.every((row) => row.revokedAt !== null)).toBe(true);
  });

  it('logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) [v1:S2]', async () => {
    const browser = new Jar();
    const otherBrowserOfA = new Jar();
    const browserOfB = new Jar();
    await login(browser, 'customer', users.customerA.email);
    await login(browser, 'admin', users.admin.email);
    await login(otherBrowserOfA, 'customer', users.customerA.email);
    await login(browserOfB, 'customer', users.customerB.email);
    const loggedOut = browser.cookies.get(COOKIE.customer) ?? '';
    const revokedBefore = await schema.prisma.refreshToken.count({
      where: { revokedAt: { not: null } },
    });

    const response = await post('/auth/logout', {
      'x-poke-slot': 'customer',
      'x-requested-with': 'poke-web',
      origin: ORIGIN,
      cookie: browser.header(),
    });
    expect(response.status).toBe(204);
    browser.take(response);
    expect(browser.lastSet).toEqual([COOKIE.customer]);
    expect(browser.cookies.has(COOKIE.customer)).toBe(false);

    // Exactly one token was revoked: the one in the slot that logged out.
    const revoked = await schema.prisma.refreshToken.findMany({
      where: { revokedAt: { not: null } },
      orderBy: { revokedAt: 'desc' },
    });
    expect(revoked.length).toBe(revokedBefore + 1);
    expect(revoked[0]?.tokenHash).toBe(hashRefreshToken(loggedOut));
    expect((await refresh(new Jar(), 'customer', loggedOut)).status).toBe(401);
    // The same browser's admin slot, the same user's other browser and another user are untouched.
    expect((await refresh(browser, 'admin')).status).toBe(200);
    expect((await refresh(otherBrowserOfA, 'customer')).status).toBe(200);
    expect((await refresh(browserOfB, 'customer')).status).toBe(200);
  });

  it('rotating the customer slot leaves the admin cookie unchanged', async () => {
    const jar = new Jar();
    await login(jar, 'customer', users.customerA.email);
    await login(jar, 'admin', users.admin.email);
    const admin = jar.cookies.get(COOKIE.admin);
    const customer = jar.cookies.get(COOKIE.customer);

    const response = await refresh(jar, 'customer');
    expect(response.status).toBe(200);
    expect(jar.lastSet).toEqual([COOKIE.customer]);
    expect(jar.cookies.get(COOKIE.customer)).not.toBe(customer);
    expect(jar.cookies.get(COOKIE.admin)).toBe(admin);

    const adminRefresh = await refresh(jar, 'admin');
    expect(adminRefresh.status).toBe(200);
    expect(jar.lastSet).toEqual([COOKIE.admin]);
  });

  it('an ADMIN signing in to the customer slot gets 403 SLOT_ROLE_MISMATCH, and the reverse too', async () => {
    for (const [slot, email] of [
      ['customer', users.admin.email],
      ['admin', users.customerA.email],
    ] as const) {
      const response = await post(
        '/auth/login',
        { 'x-poke-slot': slot },
        { email, password: PASSWORD },
      );
      expect(response.status).toBe(403);
      expect(await codeOf(response)).toBe('SLOT_ROLE_MISMATCH');
      expect(response.headers.getSetCookie()).toEqual([]);
    }
  });

  it('refresh checks the slot too: a cookie in the wrong slot, or a role changed since login, is 403', async () => {
    // A customer's refresh token presented as the admin cookie.
    const jar = new Jar();
    await login(jar, 'customer', users.customerA.email);
    const customerToken = jar.cookies.get(COOKIE.customer) ?? '';
    const crossed = await refresh(new Jar(), 'admin', customerToken);
    expect(crossed.status).toBe(403);
    expect(await codeOf(crossed)).toBe('SLOT_ROLE_MISMATCH');

    // A customer promoted to ADMIN after signing in no longer refreshes in the customer slot.
    const passwordHash = (
      await schema.prisma.user.findUniqueOrThrow({ where: { id: users.customerA.id } })
    ).passwordHash;
    const promoted = await schema.prisma.user.create({
      data: { id: randomUUID(), email: 'promoted@example.test', name: 'P', passwordHash },
    });
    const promotedJar = new Jar();
    await login(promotedJar, 'customer', promoted.email);
    await schema.prisma.user.update({ where: { id: promoted.id }, data: { role: 'ADMIN' } });
    const after = await refresh(promotedJar, 'customer');
    expect(after.status).toBe(403);
    expect(await codeOf(after)).toBe('SLOT_ROLE_MISMATCH');
  });

  it('counts login and register under the sign-in limit: the 11th call in a minute from one IP is 429', async () => {
    const from = (clientIp: string, path: string, headers: Record<string, string>, body: unknown) =>
      post(path, { ...headers, 'cf-connecting-ip': clientIp }, body);
    const wrongLogin = { email: users.customerA.email, password: 'not-the-password' };
    for (let i = 1; i <= 10; i++)
      expect(
        (await from('198.51.100.77', '/auth/login', { 'x-poke-slot': 'customer' }, wrongLogin))
          .status,
      ).toBe(401);
    const limited = await from(
      '198.51.100.77',
      '/auth/login',
      { 'x-poke-slot': 'customer' },
      wrongLogin,
    );
    expect(limited.status).toBe(429);
    expect(await codeOf(limited)).toBe('RATE_LIMITED');

    const badRegister = { email: 'x@example.test', password: 'short', name: 'X' };
    for (let i = 1; i <= 10; i++)
      expect((await from('198.51.100.78', '/auth/register', {}, badRegister)).status).toBe(400);
    expect((await from('198.51.100.78', '/auth/register', {}, badRegister)).status).toBe(429);
  });

  it('rejects a wrong password, an unknown email and a missing slot', async () => {
    const wrong = await post(
      '/auth/login',
      { 'x-poke-slot': 'customer' },
      { email: users.customerA.email, password: 'not-the-password' },
    );
    expect(await codeOf(wrong)).toBe('INVALID_CREDENTIALS');
    const unknown = await post(
      '/auth/login',
      { 'x-poke-slot': 'customer' },
      { email: 'nobody@example.test', password: PASSWORD },
    );
    expect(await codeOf(unknown)).toBe('INVALID_CREDENTIALS');
    const noSlot = await post(
      '/auth/login',
      {},
      { email: users.customerA.email, password: PASSWORD },
    );
    expect(noSlot.status).toBe(400);
    expect(await codeOf(noSlot)).toBe('VALIDATION_FAILED');
  });

  it('the cookie routes need the CSRF header and an allowlisted Origin', async () => {
    const jar = new Jar();
    await login(jar, 'customer', users.customerA.email);
    for (const headers of [
      { origin: ORIGIN },
      { 'x-requested-with': 'poke-web' },
      { 'x-requested-with': 'poke-web', origin: 'https://evil.example' },
      // Look-alikes that share only a prefix or only a suffix with the allowed origin.
      { 'x-requested-with': 'poke-web', origin: `${ORIGIN}.evil.example` },
      { 'x-requested-with': 'poke-web', origin: `${ORIGIN}0` },
      { 'x-requested-with': 'poke-web', origin: 'http://evil.localhost:5173' },
      { 'x-requested-with': 'poke-web', origin: `https://evil.example/${ORIGIN}` },
      { 'x-requested-with': 'poke-web', origin: `${ORIGIN}/` },
      { 'x-requested-with': 'poke-web', origin: 'null' },
    ]) {
      for (const path of ['/auth/refresh', '/auth/logout']) {
        const response = await post(path, {
          ...headers,
          'x-poke-slot': 'customer',
          cookie: jar.header(),
        });
        expect(response.status).toBe(403);
      }
    }
    expect((await refresh(jar, 'customer')).status).toBe(200);
  });

  it('registers a customer with an argon2id hash, signs them in, and refuses a taken email', async () => {
    const body = { email: 'New@Example.test', password: PASSWORD, name: 'New' };
    const response = await post('/auth/register', {}, body);
    expect(response.status).toBe(201);
    expect(response.headers.getSetCookie()[0]).toMatch(/^poke_rt_customer=/);
    const user = await schema.prisma.user.findUniqueOrThrow({
      where: { email: 'new@example.test' },
    });
    expect(user.role).toBe('CUSTOMER');
    // argon2id at 64 MiB, 3 passes, 4 lanes; a weaker setting fails here.
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/);
    expect(await codeOf(await post('/auth/register', {}, body))).toBe('EMAIL_TAKEN');
    const short = await post(
      '/auth/register',
      {},
      { ...body, email: 'b@example.test', password: 'short' },
    );
    expect(await codeOf(short)).toBe('VALIDATION_FAILED');
  });

  it('PATCH /me changes the caller’s own profile and nothing else', async () => {
    const token = await login(new Jar(), 'customer', users.customerB.email);
    const patch = (body: unknown) =>
      fetch(`${baseUrl}/me`, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    const response = await patch({ locale: 'en', name: 'B' });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      email: users.customerB.email,
      locale: 'en',
      name: 'B',
    });
    for (const body of [
      { role: 'ADMIN' },
      { email: 'taken-over@example.test' },
      { id: users.customerA.id },
      { sandboxId: randomUUID() },
      { passwordHash: 'x' },
    ])
      expect((await patch(body)).status).toBe(400);
    const user = await schema.prisma.user.findUniqueOrThrow({ where: { id: users.customerB.id } });
    expect(user).toMatchObject({ role: 'CUSTOMER', email: users.customerB.email });
  });
});
