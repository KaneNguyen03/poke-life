import { describe, expect, it } from 'vitest';
import { meResponseSchema, sandboxSessionResponseSchema, sessionResponseSchema } from './index.js';

const SANDBOX_ID = '00000000-0000-4000-8000-000000000502';

const USER_FIELDS = {
  id: '00000000-0000-4000-8000-000000000003',
  email: 'guest-1@sandbox.invalid',
  name: 'Demo guest',
  phone: null,
  role: 'CUSTOMER',
  locale: 'en',
};

interface Schema {
  safeParse(value: unknown): { success: boolean };
}

const SCHEMAS: [string, Schema, (user: object) => object][] = [
  ['meResponseSchema', meResponseSchema, (user) => user],
  [
    'sessionResponseSchema',
    sessionResponseSchema,
    (user) => ({ accessToken: 'access-guest-1', expiresIn: 900, user }),
  ],
  [
    'sandboxSessionResponseSchema',
    sandboxSessionResponseSchema,
    (user) => ({
      accessToken: 'access-guest-1',
      expiresIn: 900,
      user,
      sandbox: { id: SANDBOX_ID, expiresAt: '2026-12-03T00:00:00.000Z' },
    }),
  ],
];

describe.each(SCHEMAS)('sandboxId through %s', (_name, schema, wrap) => {
  const accepts = (user: object) => schema.safeParse(wrap(user)).success;

  it('rejects a user without the sandboxId key', () => {
    expect(accepts(USER_FIELDS)).toBe(false);
  });

  it('rejects sandboxId: undefined', () => {
    expect(accepts({ ...USER_FIELDS, sandboxId: undefined })).toBe(false);
  });

  it('accepts sandboxId null and a uuid', () => {
    expect(accepts({ ...USER_FIELDS, sandboxId: null })).toBe(true);
    expect(accepts({ ...USER_FIELDS, sandboxId: SANDBOX_ID })).toBe(true);
  });
});
