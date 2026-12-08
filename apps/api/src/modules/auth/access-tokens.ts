import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { Inject, Injectable } from '@nestjs/common';
import { roleSchema } from '@poke-life/contracts';
import { z } from 'zod';
import type { Actor, ActorResolver, TokenVerifier, VerifiedToken } from '../../common/actor.js';
import { AppConfig } from '../config/app-config.js';
import { Clock } from './clock.js';

/** Access tokens live 15 minutes (design §6.2). */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

const HEADER = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');

const claimsSchema = z.strictObject({
  sub: z.uuid(),
  role: roleSchema,
  sbx: z.uuid().nullable(),
  iat: z.int(),
  exp: z.int(),
});

/**
 * HS256 JWTs with the claims `sub`, `role` and `sbx` (design §6.2). The header is fixed, so a token
 * naming any other algorithm (`none`, RS256) fails the signature comparison.
 */
@Injectable()
export class AccessTokens implements TokenVerifier {
  private readonly secret: string;

  constructor(
    @Inject(AppConfig) config: AppConfig,
    @Inject(Clock) private readonly clock: Clock,
  ) {
    this.secret = config.env.JWT_SECRET;
  }

  sign(actor: Actor): string {
    const iat = Math.floor(this.clock.now().getTime() / 1000);
    const claims = {
      sub: actor.userId,
      role: actor.role,
      sbx: actor.sandboxId,
      iat,
      exp: iat + ACCESS_TOKEN_TTL_SECONDS,
    };
    const body = `${HEADER}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}`;
    return `${body}.${this.signature(body)}`;
  }

  /** The actor a valid, unexpired token names; null for anything else. */
  verify(token: string): Actor | null {
    return this.verifyToken(token)?.actor ?? null;
  }

  /** As `verify`, with the moment the token expires. */
  verifyToken(token: string): VerifiedToken | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts as [string, string, string];
    if (header !== HEADER) return null;
    const expected = Buffer.from(this.signature(`${header}.${payload}`));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    let json: unknown;
    try {
      json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    const claims = claimsSchema.safeParse(json);
    if (!claims.success) return null;
    if (claims.data.exp <= this.clock.now().getTime() / 1000) return null;
    return {
      actor: { userId: claims.data.sub, role: claims.data.role, sandboxId: claims.data.sbx },
      expiresAt: new Date(claims.data.exp * 1000),
    };
  }

  private signature(body: string): string {
    return createHmac('sha256', this.secret).update(body).digest('base64url');
  }
}

/** Reads the caller from `Authorization: Bearer <access token>`. No token or a bad one is anonymous. */
@Injectable()
export class BearerActorResolver implements ActorResolver {
  constructor(@Inject(AccessTokens) private readonly tokens: AccessTokens) {}

  resolve(request: unknown): Actor | null {
    const header = (request as IncomingMessage).headers.authorization;
    const match = typeof header === 'string' ? /^Bearer ([\w.-]+)$/.exec(header) : null;
    return match?.[1] ? this.tokens.verify(match[1]) : null;
  }
}
