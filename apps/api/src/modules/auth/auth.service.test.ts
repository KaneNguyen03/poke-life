import type * as Argon2 from 'argon2';
import { describe, expect, it, vi } from 'vitest';
import { AppConfig } from '../config/app-config.js';
import { parseEnv } from '../config/config.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UsersService } from '../users/users.service.js';
import { AccessTokens } from './access-tokens.js';
import { ARGON2_OPTIONS, AuthService, DUMMY_HASH } from './auth.service.js';
import { Clock } from './clock.js';

// Spy on argon2's verify, keeping the real implementation.
const verify = vi.hoisted(() => vi.fn());
vi.mock('argon2', async (importOriginal) => {
  const real = await importOriginal<typeof Argon2>();
  verify.mockImplementation(real.verify);
  return { ...real, verify };
});

const config = new AppConfig(parseEnv(process.env));

function serviceWith(user: { passwordHash: string } | null): AuthService {
  const users = { findByEmail: () => Promise.resolve(user) } as unknown as UsersService;
  const clock = new Clock();
  // A wrong password never reaches the database.
  const prisma = Object.create(PrismaService.prototype) as PrismaService;
  return new AuthService(prisma, users, new AccessTokens(config, clock), clock, config);
}

describe('AuthService.login timing', () => {
  it('runs one argon2 verify against a hash of the same cost when the email is unknown', async () => {
    verify.mockClear();
    await expect(
      serviceWith(null).login('customer', { email: 'nobody@example.test', password: 'guess-1234' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(verify).toHaveBeenCalledTimes(1);
    const dummy = await DUMMY_HASH;
    expect(verify).toHaveBeenCalledWith(dummy, 'guess-1234');
    // The dummy costs what a real password hash costs, so both paths take as long.
    const { memoryCost: m, timeCost: t, parallelism: p } = ARGON2_OPTIONS;
    expect(dummy).toMatch(new RegExp(`^\\$argon2id\\$v=19\\$m=${m},t=${t},p=${p}\\$`));
  });

  it('runs exactly one verify, against the user’s hash, for a wrong password', async () => {
    verify.mockClear();
    const passwordHash = await DUMMY_HASH;
    await expect(
      serviceWith({ passwordHash }).login('customer', {
        email: 'a@example.test',
        password: 'wrong-pass-1',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(verify).toHaveBeenCalledTimes(1);
  });
});
