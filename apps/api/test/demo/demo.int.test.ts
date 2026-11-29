import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import {
  meResponseSchema,
  problemSchema,
  sandboxSessionResponseSchema,
  sessionResponseSchema,
} from '@poke-life/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp } from '../setup/app.js';
import { DemoClient, Jar, ManualClock, ORIGIN } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import { AccessTokens } from '../../src/modules/auth/access-tokens.js';
import { Clock } from '../../src/modules/auth/clock.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import {
  MAX_LIVE_SANDBOXES,
  SEED_SANDBOX_EXPIRES_AT,
  SEED_SANDBOX_ID,
} from '../../src/modules/demo/sandbox.constants.js';

describe('demo sandboxes', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  let app: INestApplication;
  let demo: DemoClient;
  let ipCounter = 0;
  /** A fresh client IP per call site, so the 5-per-hour limit only bites where a test wants it. */
  const ip = () => `203.0.113.${++ipCounter}`;

  const realCustomer = { userId: randomUUID(), role: 'CUSTOMER', sandboxId: null } as const;
  const realAdmin = { userId: randomUUID(), role: 'ADMIN', sandboxId: null } as const;
  const tokenFor = (actor: {
    userId: string;
    role: 'CUSTOMER' | 'ADMIN';
    sandboxId: string | null;
  }) => app.get(AccessTokens).sign(actor);

  beforeAll(async () => {
    for (const [name, actor] of Object.entries({ realCustomer, realAdmin }))
      await schema.prisma.user.create({
        data: {
          id: actor.userId,
          email: `${name.toLowerCase()}@example.test`,
          name,
          role: actor.role,
          passwordHash: 'not-a-real-hash',
        },
      });
    await schema.prisma.sandbox.create({
      data: { id: SEED_SANDBOX_ID, ipHash: 'seed', expiresAt: SEED_SANDBOX_EXPIRES_AT },
    });
    let baseUrl: string;
    ({ app, baseUrl } = await startApp({
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], REGISTRATION_ENABLED: false, WEB_ORIGINS: [ORIGIN] },
      overrides: [
        { provide: PrismaService, useValue: schema.prisma },
        { provide: Clock, useValue: clock },
      ],
    }));
    demo = new DemoClient(baseUrl);
  });

  afterAll(async () => {
    await app.close();
  });

  /** A new sandbox, its customer's session and the jar holding the customer cookie. */
  async function newSandbox() {
    const { response, body, jar } = await demo.createSandbox(ip());
    expect(response.status).toBe(201);
    return { session: sandboxSessionResponseSchema.parse(body), jar };
  }

  it('creates a sandbox with a guest customer and a guest admin, and signs the customer in', async () => {
    const clientIp = ip();
    const { response, body, jar } = await demo.createSandbox(clientIp);
    expect(response.status).toBe(201);
    const session = sandboxSessionResponseSchema.parse(body);
    expect(jar.lastSet).toEqual(['poke_rt_customer']);
    expect(session.user).toMatchObject({ role: 'CUSTOMER', sandboxId: session.sandbox.id });
    expect(new Date(session.sandbox.expiresAt).getTime()).toBe(clock.ms + 24 * 3600 * 1000);
    expect(app.get(AccessTokens).verify(session.accessToken)).toEqual({
      userId: session.user.id,
      role: 'CUSTOMER',
      sandboxId: session.sandbox.id,
    });

    const guests = await schema.prisma.user.findMany({
      where: { sandboxId: session.sandbox.id },
      orderBy: { role: 'asc' },
    });
    expect(guests.map((g) => g.role)).toEqual(['CUSTOMER', 'ADMIN']);
    for (const guest of guests)
      expect(guest.email).toMatch(/^[a-z]+-[0-9a-f]{16}@sandbox\.invalid$/);
    const sandbox = await schema.prisma.sandbox.findUniqueOrThrow({
      where: { id: session.sandbox.id },
    });
    expect(sandbox.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sandbox.ipHash).not.toContain(clientIp);
  });

  it('admin-session sets only the admin cookie, for the admin of the caller’s own sandbox', async () => {
    const a = await newSandbox();
    const b = await newSandbox();

    const response = await demo.adminSession(ip(), a.session.accessToken, a.jar);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(a.jar.lastSet).toEqual(['poke_rt_admin']);

    // The admin tab gets its token from refresh in the admin slot.
    const refreshed = await demo.refresh(ip(), 'admin', a.jar);
    expect(refreshed.status).toBe(200);
    const adminSession = sessionResponseSchema.parse(await refreshed.json());
    const adminMe = meResponseSchema.parse(await (await demo.me(adminSession.accessToken)).json());
    expect(adminMe).toMatchObject({ role: 'ADMIN', sandboxId: a.session.sandbox.id });
    const aAdmin = await schema.prisma.user.findFirstOrThrow({
      where: { sandboxId: a.session.sandbox.id, role: 'ADMIN' },
    });
    expect(adminMe.id).toBe(aAdmin.id);

    // The customer tab keeps its own session, side by side in the same jar.
    const customerMe = meResponseSchema.parse(await (await demo.me(a.session.accessToken)).json());
    expect(customerMe).toMatchObject({ id: a.session.user.id, role: 'CUSTOMER' });
    expect((await demo.refresh(ip(), 'customer', a.jar)).status).toBe(200);

    // B's customer gets B's admin, never A's.
    expect((await demo.adminSession(ip(), b.session.accessToken, b.jar)).status).toBe(204);
    const bAdmin = sessionResponseSchema.parse(
      await (await demo.refresh(ip(), 'admin', b.jar)).json(),
    );
    expect(bAdmin.user).toMatchObject({ role: 'ADMIN', sandboxId: b.session.sandbox.id });
    expect(bAdmin.user.id).not.toBe(aAdmin.id);
  });

  it('admin-session refuses a real customer, a sandbox admin and a real admin with 403', async () => {
    const a = await newSandbox();
    const aAdmin = await schema.prisma.user.findFirstOrThrow({
      where: { sandboxId: a.session.sandbox.id, role: 'ADMIN' },
    });
    const callers = {
      realCustomer: tokenFor(realCustomer),
      sandboxAdmin: tokenFor({ userId: aAdmin.id, role: 'ADMIN', sandboxId: a.session.sandbox.id }),
      realAdmin: tokenFor(realAdmin),
    };
    for (const [name, token] of Object.entries(callers)) {
      const jar = new Jar();
      const response = await demo.adminSession(ip(), token, jar);
      expect({ name, status: response.status }).toEqual({ name, status: 403 });
      expect(problemSchema.parse(await response.json()).code).toBe('FORBIDDEN');
      expect(jar.lastSet).toEqual([]);
    }
    expect((await demo.adminSession(ip(), undefined, new Jar())).status).toBe(401);
  });

  it('the 6th sandbox in an hour from one client IP gets 429; another IP does not', async () => {
    const clientIp = ip();
    for (let i = 0; i < 5; i++)
      expect((await demo.createSandbox(clientIp)).response.status).toBe(201);
    const sixth = await demo.createSandbox(clientIp);
    expect(sixth.response.status).toBe(429);
    expect(problemSchema.parse(sixth.body).code).toBe('RATE_LIMITED');
    expect(sixth.response.headers.get('retry-after')).toMatch(/^\d+$/);
    expect((await demo.createSandbox(ip())).response.status).toBe(201);
  });

  it('refresh and admin-session are refused from the sandbox’s expiresAt on: 401 SANDBOX_EXPIRED', async () => {
    const a = await newSandbox();
    const expire = (at: Date) =>
      schema.prisma.sandbox.update({
        where: { id: a.session.sandbox.id },
        data: { expiresAt: at },
      });

    // One millisecond before expiry, both still work.
    await expire(new Date(clock.ms + 1));
    expect((await demo.refresh(ip(), 'customer', a.jar)).status).toBe(200);
    expect((await demo.adminSession(ip(), a.session.accessToken, a.jar)).status).toBe(204);

    // At expiresAt exactly, the customer slot, the admin slot and admin-session are refused.
    await expire(new Date(clock.ms));
    for (const slot of ['customer', 'admin'] as const) {
      const response = await demo.refresh(ip(), slot, a.jar);
      expect({ slot, status: response.status }).toEqual({ slot, status: 401 });
      expect(problemSchema.parse(await response.json()).code).toBe('SANDBOX_EXPIRED');
      expect(a.jar.lastSet).toEqual([`poke_rt_${slot}`]); // cleared
    }
    const again = await demo.adminSession(ip(), a.session.accessToken, new Jar());
    expect(again.status).toBe(401);
    expect(problemSchema.parse(await again.json()).code).toBe('SANDBOX_EXPIRED');
  });

  it(`stops at ${MAX_LIVE_SANDBOXES} live sandboxes with 503 DEMO_FULL; expired and seed ones do not count`, async () => {
    await schema.prisma.sandbox.deleteMany({ where: { id: { not: SEED_SANDBOX_ID } } });
    const nextExpiry = clock.ms + 2 * 3600 * 1000;
    await schema.prisma.sandbox.createMany({
      data: [
        ...Array.from({ length: MAX_LIVE_SANDBOXES - 1 }, (_, i) => ({
          id: randomUUID(),
          ipHash: 'test',
          expiresAt: new Date(nextExpiry + i * 1000),
        })),
        { id: randomUUID(), ipHash: 'test', expiresAt: new Date(clock.ms - 1) },
      ],
    });
    expect((await demo.createSandbox(ip())).response.status).toBe(201); // the 500th
    const full = await demo.createSandbox(ip());
    expect(full.response.status).toBe(503);
    expect(problemSchema.parse(full.body).code).toBe('DEMO_FULL');
    expect(full.jar.lastSet).toEqual([]);
    expect(Number(full.response.headers.get('retry-after'))).toBe(2 * 3600);
    await schema.prisma.sandbox.deleteMany({ where: { id: { not: SEED_SANDBOX_ID } } });
  });
});
