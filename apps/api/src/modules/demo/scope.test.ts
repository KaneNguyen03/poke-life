import { describe, expect, it } from 'vitest';
import type { Actor } from '../../common/actor.js';
import { SEED_SANDBOX_ID } from './sandbox.constants.js';
import { scopeFor } from './scope.js';

const OWN = '00000000-0000-4000-8000-000000000501';
const realAdmin: Actor = {
  userId: '00000000-0000-4000-8000-0000000000ad',
  role: 'ADMIN',
  sandboxId: null,
};
const sandboxAdmin: Actor = {
  userId: '00000000-0000-4000-8000-0000000001ad',
  role: 'ADMIN',
  sandboxId: OWN,
};

describe('scopeFor', () => {
  it('filters nothing for the real admin, for reads and for writes', () => {
    // `{ sandboxId: null }` would mean `sandbox_id IS NULL` to Prisma and hide every demo row.
    expect(scopeFor(realAdmin, 'read')).toEqual({});
    expect(scopeFor(realAdmin, 'write')).toEqual({});
  });

  it('lets a sandbox admin read their own sandbox and the seed sandbox, nothing else', () => {
    expect(scopeFor(sandboxAdmin, 'read')).toEqual({ sandboxId: { in: [OWN, SEED_SANDBOX_ID] } });
  });

  it('lets a sandbox admin write only their own sandbox, never seed rows', () => {
    expect(scopeFor(sandboxAdmin, 'write')).toEqual({ sandboxId: OWN });
  });

  it('refuses a customer: customers are scoped by ownership', () => {
    for (const sandboxId of [null, OWN])
      expect(() =>
        scopeFor({ userId: realAdmin.userId, role: 'CUSTOMER', sandboxId }, 'read'),
      ).toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
  });
});
