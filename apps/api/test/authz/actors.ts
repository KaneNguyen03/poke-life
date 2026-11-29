import type { INestApplicationContext } from '@nestjs/common';
import type { Actor } from '../../src/common/actor.js';
import { AccessTokens } from '../../src/modules/auth/access-tokens.js';

export const SANDBOX_1 = '00000000-0000-4000-8000-000000000501';
export const SANDBOX_2 = '00000000-0000-4000-8000-000000000502';

/**
 * The callers every route is run as (design §6.3, §10): the six of the design, plus each sandbox's
 * guest customer, the only caller `admin-session` serves (§6.5).
 */
export const ACTORS = {
  customerA: { userId: '00000000-0000-4000-8000-0000000000a1', role: 'CUSTOMER', sandboxId: null },
  customerB: { userId: '00000000-0000-4000-8000-0000000000b1', role: 'CUSTOMER', sandboxId: null },
  realAdmin: { userId: '00000000-0000-4000-8000-0000000000ad', role: 'ADMIN', sandboxId: null },
  sandbox1Admin: {
    userId: '00000000-0000-4000-8000-0000000001ad',
    role: 'ADMIN',
    sandboxId: SANDBOX_1,
  },
  sandbox2Admin: {
    userId: '00000000-0000-4000-8000-0000000002ad',
    role: 'ADMIN',
    sandboxId: SANDBOX_2,
  },
  sandbox1Customer: {
    userId: '00000000-0000-4000-8000-0000000001c1',
    role: 'CUSTOMER',
    sandboxId: SANDBOX_1,
  },
  sandbox2Customer: {
    userId: '00000000-0000-4000-8000-0000000002c1',
    role: 'CUSTOMER',
    sandboxId: SANDBOX_2,
  },
} as const satisfies Record<string, Actor>;

export type ActorName = 'anon' | keyof typeof ACTORS;
export const ACTOR_NAMES: ActorName[] = [
  'anon',
  ...(Object.keys(ACTORS) as (keyof typeof ACTORS)[]),
];

/**
 * A real access token for a named caller, signed by the app's own `AccessTokens` and checked by the
 * real resolver, so the matrix calls every route as callers the API itself would accept.
 */
export function accessTokenFor(app: INestApplicationContext, name: keyof typeof ACTORS): string {
  return app.get(AccessTokens).sign(ACTORS[name]);
}
