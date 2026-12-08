import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export type Role = 'CUSTOMER' | 'ADMIN';

/** Who is calling. `sandboxId` is null for real users and the sandbox's id for demo guests (§6.5). */
export interface Actor {
  userId: string;
  role: Role;
  sandboxId: string | null;
}

/**
 * Reads the caller from a request. Bound to access-token verification by the auth module
 * (`AccessTokensModule`); there is no other implementation outside the tests' own modules.
 */
export interface ActorResolver {
  resolve(request: unknown): Actor | null | Promise<Actor | null>;
}

/** Injection token of the `ActorResolver`. */
export const ACTOR_RESOLVER = Symbol('ACTOR_RESOLVER');

export interface VerifiedToken {
  actor: Actor;
  expiresAt: Date;
}

/**
 * Checks an access token for the realtime handshake. Bound to the auth module's `AccessTokens`, the
 * verifier the HTTP side uses, so a socket and a request accept exactly the same tokens.
 */
export interface TokenVerifier {
  verifyToken(token: string): VerifiedToken | null;
}

/** Injection token of the `TokenVerifier`. */
export const TOKEN_VERIFIER = Symbol('TOKEN_VERIFIER');

const actors = new WeakMap<object, Actor | null>();

/** Set by the policy guard once per request. */
export function setActor(request: object, actor: Actor | null): void {
  actors.set(request, actor);
}

export function getActor(request: object): Actor | null {
  return actors.get(request) ?? null;
}

/** The caller resolved by the policy guard; null on a public route called anonymously. */
export const CurrentActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Actor | null =>
    getActor(context.switchToHttp().getRequest<object>()),
);
