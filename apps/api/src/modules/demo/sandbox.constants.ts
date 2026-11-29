/**
 * The fixed seed sandbox (design §6.5). It never expires, the cleanup never deletes it, and every
 * sandbox admin reads its rows, so the board and the statistics are not empty in a new sandbox. The
 * seed (`prisma/seed`) creates it in both profiles.
 */
export const SEED_SANDBOX_ID = '00000000-5eed-4000-8000-000000000001';
/** The seed sandbox's `expiresAt`: never, in practice. */
export const SEED_SANDBOX_EXPIRES_AT = new Date('9999-12-31T00:00:00.000Z');

/** A sandbox lives 24 hours from "Try the demo". */
export const SANDBOX_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * The cleanup deletes only sandboxes whose `expiresAt` is strictly more than this far in the past.
 * Refresh and `admin-session` are refused from `expiresAt` on, and an access token lives at most
 * this long, so no valid token ever names a deleted user. `test/demo/session-timing.int.test.ts`
 * fails if the access-token lifetime ever exceeds it.
 */
export const SANDBOX_CLEANUP_DELAY_MS = 15 * 60 * 1000;

/** At most this many sandboxes are alive (not yet expired) at once; the seed sandbox not counted. */
export const MAX_LIVE_SANDBOXES = 500;
