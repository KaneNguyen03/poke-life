import type { INestApplication } from '@nestjs/common';
import {
  meResponseSchema,
  sandboxSessionResponseSchema,
  sessionResponseSchema,
  type SessionResponse,
} from '@poke-life/contracts';
import { argon2id, hash } from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seed } from '../../prisma/seed/seed.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { startApp } from '../setup/app.js';
import { DemoClient, ORIGIN } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';

const DEV_ACCOUNT_PASSWORD = 'fake-dev-password-123';
const GUEST_PASSWORD = 'fake-guest-password-123';

describe('real session responses parse with the schemas the web client uses', () => {
  const schema = useTestSchema();
  let app: INestApplication;
  let demo: DemoClient;
  let ipCounter = 0;
  const ip = () => `203.0.113.${++ipCounter}`;

  beforeAll(async () => {
    await seed(schema.prisma, { profile: 'dev', devAccountPassword: DEV_ACCOUNT_PASSWORD });
    let baseUrl: string;
    ({ app, baseUrl } = await startApp({
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], REGISTRATION_ENABLED: false, WEB_ORIGINS: [ORIGIN] },
      overrides: [{ provide: PrismaService, useValue: schema.prisma }],
    }));
    demo = new DemoClient(baseUrl);
  });

  afterAll(async () => {
    await app.close();
  });

  async function parsedSession(response: Response): Promise<SessionResponse> {
    expect(response.status).toBe(200);
    const session = sessionResponseSchema.parse(await response.json());
    const me = meResponseSchema.parse(await (await demo.me(session.accessToken)).json());
    expect(me).toEqual(session.user);
    return session;
  }

  it('a seeded real customer and admin sign in with sandboxId null', async () => {
    for (const [slot, email] of [
      ['customer', 'customer@dev.poke'],
      ['admin', 'admin@dev.poke'],
    ] as const) {
      const session = await parsedSession(
        await demo.login(ip(), slot, { email, password: DEV_ACCOUNT_PASSWORD }),
      );
      expect(session.user).toMatchObject({ email, sandboxId: null });
    }
  });

  it('a demo guest and its admin get sessions whose sandboxId is the sandbox id', async () => {
    const created = await demo.createSandbox(ip());
    expect(created.response.status).toBe(201);
    const { sandbox, user } = sandboxSessionResponseSchema.parse(created.body);
    expect(user.sandboxId).toBe(sandbox.id);

    const customer = await parsedSession(await demo.refresh(ip(), 'customer', created.jar));
    expect(customer.user).toMatchObject({ role: 'CUSTOMER', sandboxId: sandbox.id });

    expect((await demo.adminSession(ip(), customer.accessToken, created.jar)).status).toBe(204);
    const admin = await parsedSession(await demo.refresh(ip(), 'admin', created.jar));
    expect(admin.user).toMatchObject({ role: 'ADMIN', sandboxId: sandbox.id });

    await schema.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hash(GUEST_PASSWORD, { type: argon2id }) },
    });
    const login = await parsedSession(
      await demo.login(ip(), 'customer', { email: user.email, password: GUEST_PASSWORD }),
    );
    expect(login.user).toMatchObject({ id: user.id, sandboxId: sandbox.id });
  });
});
