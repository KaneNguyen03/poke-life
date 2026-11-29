import { SetMetadata } from '@nestjs/common';

/**
 * Every route declares exactly one policy (design §6.3), on the handler or on its controller.
 * A route with none stops the boot (`PolicyBootCheck`).
 *
 * - `public`: anyone, signed in or not.
 * - `authenticated`: any signed-in user.
 * - `owner`: a signed-in user, and the handler scopes its query by the caller
 *   (`where: { id, userId }`), so another user's resource is a 404.
 * - `admin`: role ADMIN, sandbox admins included. With `real`, sandbox admins get 403
 *   `DEMO_READ_ONLY`.
 */
export type RoutePolicy =
  | { kind: 'public' }
  | { kind: 'authenticated' }
  | { kind: 'owner'; resource: string }
  | { kind: 'admin'; real: boolean };

export const POLICY_METADATA = 'poke:policy';

const declare = (policy: RoutePolicy) => SetMetadata(POLICY_METADATA, policy);

export const Policy = {
  public: () => declare({ kind: 'public' }),
  authenticated: () => declare({ kind: 'authenticated' }),
  owner: (resource: string) => declare({ kind: 'owner', resource }),
  admin: (options: { real?: boolean } = {}) =>
    declare({ kind: 'admin', real: options.real ?? false }),
};

export function describePolicy(policy: RoutePolicy): string {
  switch (policy.kind) {
    case 'owner':
      return `owner(${policy.resource})`;
    case 'admin':
      return policy.real ? 'admin({ real: true })' : 'admin';
    default:
      return policy.kind;
  }
}
