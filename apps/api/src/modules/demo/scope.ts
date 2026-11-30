import type { Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { SEED_SANDBOX_ID } from './sandbox.constants.js';

export interface SandboxScope {
  sandboxId?: string | { in: string[] };
}

export function scopeFor(actor: Actor, access: 'read' | 'write'): SandboxScope {
  if (actor.role !== 'ADMIN') throw new AppError('FORBIDDEN', 'This route is for admins.');
  if (actor.sandboxId === null) return {};
  return access === 'read'
    ? { sandboxId: { in: [actor.sandboxId, SEED_SANDBOX_ID] } }
    : { sandboxId: actor.sandboxId };
}
