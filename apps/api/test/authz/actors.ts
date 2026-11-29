import type { IncomingMessage } from 'node:http';
import type { Actor, ActorResolver } from '../../src/common/actor.js';

/** The six callers every route is run as (design §6.3, §10). */
export const ACTORS = {
  customerA: { userId: '00000000-0000-4000-8000-0000000000a1', role: 'CUSTOMER', sandboxId: null },
  customerB: { userId: '00000000-0000-4000-8000-0000000000b1', role: 'CUSTOMER', sandboxId: null },
  realAdmin: { userId: '00000000-0000-4000-8000-0000000000ad', role: 'ADMIN', sandboxId: null },
  sandbox1Admin: {
    userId: '00000000-0000-4000-8000-0000000001ad',
    role: 'ADMIN',
    sandboxId: '00000000-0000-4000-8000-000000000501',
  },
  sandbox2Admin: {
    userId: '00000000-0000-4000-8000-0000000002ad',
    role: 'ADMIN',
    sandboxId: '00000000-0000-4000-8000-000000000502',
  },
} as const satisfies Record<string, Actor>;

export type ActorName = 'anon' | keyof typeof ACTORS;
export const ACTOR_NAMES: ActorName[] = [
  'anon',
  ...(Object.keys(ACTORS) as (keyof typeof ACTORS)[]),
];

/** Test-only header naming the caller. PR 4b replaces it with real access tokens. */
export const TEST_ACTOR_HEADER = 'x-test-actor';

export const testActorResolver: ActorResolver = {
  resolve(request) {
    const name = (request as IncomingMessage).headers[TEST_ACTOR_HEADER];
    return typeof name === 'string' && name in ACTORS ? ACTORS[name as keyof typeof ACTORS] : null;
  },
};
