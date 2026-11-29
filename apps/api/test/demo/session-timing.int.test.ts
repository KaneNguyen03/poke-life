import { describe, expect, it } from 'vitest';
import { AccessTokens, ACCESS_TOKEN_TTL_SECONDS } from '../../src/modules/auth/access-tokens.js';
import { Clock } from '../../src/modules/auth/clock.js';
import { AppConfig } from '../../src/modules/config/app-config.js';
import { parseEnv } from '../../src/modules/config/config.schema.js';
import { SANDBOX_CLEANUP_DELAY_MS } from '../../src/modules/demo/sandbox.constants.js';

// Needs no database. It lives in test/, not beside either constant, because only test/ may import
// both the auth and the demo module (design §6.6), and the unit project reads src/ only.
describe('access-token lifetime and sandbox cleanup delay', () => {
  it('no access token outlives the cleanup delay, so none names a deleted guest', () => {
    expect(ACCESS_TOKEN_TTL_SECONDS * 1000).toBeLessThanOrEqual(SANDBOX_CLEANUP_DELAY_MS);
    // The lifetime a signed token really carries, in case the constant stops being the source.
    const tokens = new AccessTokens(
      new AppConfig(
        parseEnv({ ...process.env, JWT_SECRET: 'test-only-secret-that-is-long-enough' }),
      ),
      new Clock(),
    );
    const token = tokens.sign({
      userId: '00000000-0000-4000-8000-0000000000a1',
      role: 'CUSTOMER',
      sandboxId: '00000000-0000-4000-8000-000000000501',
    });
    const { iat, exp } = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString(),
    ) as { iat: number; exp: number };
    expect((exp - iat) * 1000).toBeLessThanOrEqual(SANDBOX_CLEANUP_DELAY_MS);
  });
});
