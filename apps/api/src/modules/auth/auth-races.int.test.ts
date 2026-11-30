import { randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp } from '../../../test/setup/app.js';
import { useTestSchema } from '../../../test/setup/test-schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashRefreshToken } from './auth.service.js';

// Revoking a family (logout, reuse detection) races refreshes of the same family. Whatever the
// interleaving, once the revoking request has answered, no token of the family may be live.
// Each trial is one real interleaving; the old code leaked in about 4–15 % of them (QA B1).

const ORIGIN = 'http://localhost:5173';
const TRIALS = 40;

describe('auth: revoking a family against concurrent refreshes', () => {
  const schema = useTestSchema();
  let app: INestApplication;
  let baseUrl: string;
  const userId = randomUUID();

  beforeAll(async () => {
    await schema.prisma.user.create({
      data: {
        id: userId,
        email: 'race@example.test',
        name: 'Race',
        passwordHash: 'not-a-real-hash',
      },
    });
    ({ app, baseUrl } = await startApp({
      env: { WEB_ORIGINS: [ORIGIN] },
      overrides: [{ provide: PrismaService, useValue: schema.prisma }],
    }));
  });

  afterAll(async () => {
    await app.close();
  });

  /** Calls a cookie route; returns the status and, on 200, the new refresh token. */
  async function call(path: string, token: string): Promise<{ status: number; next?: string }> {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'x-poke-slot': 'customer',
        'x-requested-with': 'poke-web',
        origin: ORIGIN,
        cookie: `poke_rt_customer=${token}`,
      },
    });
    await response.arrayBuffer();
    const next = response.headers.getSetCookie()[0]?.split(';')[0]?.split('=')[1];
    return { status: response.status, ...(response.status === 200 && next ? { next } : {}) };
  }

  /**
   * A family as login leaves it (its first token's id is the family id). With `replacedAgoMs`, that
   * first token was replaced that long ago by a second, live token.
   */
  async function family(replacedAgoMs?: number) {
    const familyId = randomUUID();
    const first = randomBytes(32).toString('base64url');
    const second = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 86_400_000);
    await schema.prisma.refreshToken.create({
      data: { id: familyId, userId, familyId, tokenHash: hashRefreshToken(first), expiresAt },
    });
    if (replacedAgoMs !== undefined) {
      const child = await schema.prisma.refreshToken.create({
        data: {
          id: randomUUID(),
          userId,
          familyId,
          tokenHash: hashRefreshToken(second),
          expiresAt,
        },
      });
      await schema.prisma.refreshToken.update({
        where: { id: familyId },
        data: { replacedAt: new Date(Date.now() - replacedAgoMs), replacedById: child.id },
      });
    }
    return { familyId, first, second };
  }

  const live = (familyId: string) =>
    schema.prisma.refreshToken.count({ where: { familyId, revokedAt: null, replacedAt: null } });

  it('logout racing a refresh leaves no live token', async () => {
    const leaks: number[] = [];
    for (let i = 0; i < TRIALS; i++) {
      const f = await family();
      const [refreshed, loggedOut] = await Promise.all([
        call('/auth/refresh', f.first),
        call('/auth/logout', f.first),
      ]);
      expect(loggedOut.status).toBe(204);
      if ((await live(f.familyId)) > 0) leaks.push(i);
      if (refreshed.next) expect((await call('/auth/refresh', refreshed.next)).status).toBe(401);
    }
    expect(leaks).toEqual([]);
  });

  it('reuse detection racing a refresh of the newest token leaves no live token', async () => {
    const leaks: number[] = [];
    for (let i = 0; i < TRIALS; i++) {
      const f = await family(11_000);
      const [newest, reused] = await Promise.all([
        call('/auth/refresh', f.second),
        new Promise((resolve) => setTimeout(resolve, i % 8)).then(() =>
          call('/auth/refresh', f.first),
        ),
      ]);
      expect(reused.status).toBe(401);
      if ((await live(f.familyId)) > 0) leaks.push(i);
      if (newest.next) expect((await call('/auth/refresh', newest.next)).status).toBe(401);
    }
    expect(leaks).toEqual([]);
  });

  it('a thief rotating in a loop is signed out by the victim’s reuse', async () => {
    const leaks: number[] = [];
    for (let i = 0; i < TRIALS / 2; i++) {
      const f = await family(11_000);
      const thief = (async () => {
        let token = f.second;
        for (let n = 0; n < 30; n++) {
          const r = await call('/auth/refresh', token);
          if (!r.next) return;
          token = r.next;
        }
      })();
      const victim = new Promise((resolve) => setTimeout(resolve, i % 10)).then(() =>
        call('/auth/refresh', f.first),
      );
      await Promise.all([thief, victim]);
      if ((await live(f.familyId)) > 0) leaks.push(i);
    }
    expect(leaks).toEqual([]);
  });
});
