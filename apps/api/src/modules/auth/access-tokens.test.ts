import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Actor } from '../../common/actor.js';
import { AppConfig } from '../config/app-config.js';
import { parseEnv } from '../config/config.schema.js';
import { AccessTokens, BearerActorResolver } from './access-tokens.js';
import { Clock } from './clock.js';

const SECRET = 'unit-test-secret-that-is-long-enough';
const ACTOR: Actor = {
  userId: '00000000-0000-4000-8000-0000000000a1',
  role: 'CUSTOMER',
  sandboxId: null,
};

class FixedClock extends Clock {
  constructor(public ms: number) {
    super();
  }
  override now(): Date {
    return new Date(this.ms);
  }
}

const config = new AppConfig(parseEnv({ ...process.env, JWT_SECRET: SECRET }));
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const sign = (body: string, secret = SECRET) =>
  `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;

describe('AccessTokens', () => {
  it('round-trips the claims sub, role and sbx, and expires after 15 minutes', () => {
    const clock = new FixedClock(1_800_000_000_000);
    const tokens = new AccessTokens(config, clock);
    const token = tokens.sign(ACTOR);
    expect(tokens.verify(token)).toEqual(ACTOR);
    const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as {
      iat: number;
      exp: number;
    };
    expect(claims.exp - claims.iat).toBe(900);
    clock.ms += 899_000;
    expect(tokens.verify(token)).toEqual(ACTOR);
    clock.ms += 1_000;
    expect(tokens.verify(token)).toBeNull();
  });

  it('rejects another secret, a changed payload, alg none and garbage', () => {
    const clock = new FixedClock(Date.now());
    const tokens = new AccessTokens(config, clock);
    const [header = '', payload = ''] = tokens.sign(ACTOR).split('.');
    const now = Math.floor(clock.ms / 1000);
    const admin = b64({ sub: ACTOR.userId, role: 'ADMIN', sbx: null, iat: now, exp: now + 900 });
    expect(
      tokens.verify(sign(`${header}.${payload}`, 'another-secret-that-is-long-enough')),
    ).toBeNull();
    expect(tokens.verify(`${header}.${admin}.${tokens.sign(ACTOR).split('.')[2]}`)).toBeNull();
    expect(tokens.verify(`${b64({ alg: 'none', typ: 'JWT' })}.${admin}.`)).toBeNull();
    expect(tokens.verify(sign(`${b64({ alg: 'HS512', typ: 'JWT' })}.${admin}`))).toBeNull();
    expect(tokens.verify('not.a.token')).toBeNull();
    expect(tokens.verify('')).toBeNull();
  });
});

describe('BearerActorResolver', () => {
  const tokens = new AccessTokens(config, new Clock());
  const resolver = new BearerActorResolver(tokens);
  const resolve = (headers: Record<string, string>) => resolver.resolve({ headers });

  it('reads the caller from a Bearer access token only', () => {
    expect(resolve({ authorization: `Bearer ${tokens.sign(ACTOR)}` })).toEqual(ACTOR);
    expect(resolve({})).toBeNull();
    expect(resolve({ authorization: tokens.sign(ACTOR) })).toBeNull();
    // PR 4a's test-only caller header is not read by the real resolver, whatever it names.
    for (const name of [
      'customerA',
      'customerB',
      'realAdmin',
      'adminReal',
      'sandbox1Admin',
      'sandbox2Admin',
      'admin',
      'ADMIN',
      ACTOR.userId,
      'true',
    ])
      expect(resolve({ 'x-test-actor': name })).toBeNull();
  });
});
