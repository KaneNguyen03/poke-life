import type { Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { SEED_SANDBOX_ID } from './sandbox.constants.js';

/**
 * A where-fragment on `sandboxId`, spread into a Prisma `where` of any table that has the column:
 * `{ where: { id, ...scopeFor(actor, 'read') } }`. `{}` filters nothing. It is never
 * `{ sandboxId: null }`, which Prisma reads as `sandbox_id IS NULL` and would hide every demo row
 * from the real admin.
 */
export interface SandboxScope {
  sandboxId?: string | { in: string[] };
}

/**
 * The one helper every admin query goes through (design §6.3, §6.5):
 * - a real admin: everything (`{}`);
 * - a sandbox admin reading: their own sandbox and the seed sandbox;
 * - a sandbox admin writing or transitioning: their own sandbox only, never seed rows.
 *
 * Customers are scoped by ownership (`where: { id, userId }`), not here; calling this for one is a
 * bug, and it fails closed.
 */
export function scopeFor(actor: Actor, access: 'read' | 'write'): SandboxScope {
  if (actor.role !== 'ADMIN') throw new AppError('FORBIDDEN', 'This route is for admins.');
  if (actor.sandboxId === null) return {};
  return access === 'read'
    ? { sandboxId: { in: [actor.sandboxId, SEED_SANDBOX_ID] } }
    : { sandboxId: actor.sandboxId };
}
