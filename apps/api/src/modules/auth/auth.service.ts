import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  SLOT_ROLES,
  type LoginBody,
  type RegisterBody,
  type SessionResponse,
  type Slot,
} from '@poke-life/contracts';
import type { RefreshToken, User } from '@prisma/client';
import { argon2id, hash, verify } from 'argon2';
import { AppError } from '../../common/app-error.js';
import { AppConfig } from '../config/app-config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toMe, UsersService } from '../users/users.service.js';
import { ACCESS_TOKEN_TTL_SECONDS, AccessTokens } from './access-tokens.js';
import { Clock } from './clock.js';
import { REFRESH_TOKEN_TTL_SECONDS } from './cookies.js';

/** A replaced token presented within this window is a race between tabs, not reuse (design §6.2). */
export const REFRESH_RACE_GRACE_MS = 10_000;

/** A session: the response body, and the refresh token to put in the slot's cookie. */
export interface IssuedSession {
  body: SessionResponse;
  refreshToken: string;
}

/** Refresh tokens are 256 random bits, stored only as their sha256 (design §6.2). */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Lets a sign-in for an unknown email cost one argon2 verify too, so timing does not tell. */
const DUMMY_HASH = hash('not-a-password-of-anyone', { type: argon2id });

/** Thrown inside the rotation transaction when another request rotated the token first. */
class LostRotation extends Error {}

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(UsersService) private readonly users: UsersService,
    @Inject(AccessTokens) private readonly accessTokens: AccessTokens,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(AppConfig) private readonly config: AppConfig,
  ) {}

  /** Creates a customer and signs them in to the customer slot. */
  async register(body: RegisterBody): Promise<IssuedSession> {
    if (!this.config.env.REGISTRATION_ENABLED)
      throw new AppError('REGISTRATION_DISABLED', 'Registration is switched off.');
    const passwordHash = await hash(body.password, { type: argon2id });
    const user = await this.users.createCustomer({
      email: body.email,
      name: body.name,
      passwordHash,
    });
    return this.issue(user, randomUUID());
  }

  /** Signs in to one slot. A slot accepts only its role: 403 `SLOT_ROLE_MISMATCH` otherwise. */
  async login(slot: Slot, body: LoginBody): Promise<IssuedSession> {
    const user = await this.users.findByEmail(body.email);
    const valid = await verify(user?.passwordHash ?? (await DUMMY_HASH), body.password);
    if (!user || !valid) throw new AppError('INVALID_CREDENTIALS', 'Wrong email or password.');
    assertSlotRole(slot, user);
    return this.issue(user, randomUUID());
  }

  /**
   * Rotates the slot's refresh token (design §6.2):
   * - an unknown or expired token is 401 `UNAUTHENTICATED`;
   * - a token replaced less than 10 s ago is 409 `REFRESH_RACE`, and nothing is revoked;
   * - a token replaced earlier, or revoked, is reuse: the family is revoked, 401 `REFRESH_REUSED`.
   */
  async refresh(slot: Slot, presented: string | undefined): Promise<IssuedSession> {
    const row = await this.findToken(presented);
    if (!row) throw new AppError('UNAUTHENTICATED', 'Sign in again.');
    await this.assertUsable(row);
    assertSlotRole(slot, row.user);
    const token = newRefreshToken();
    const now = this.clock.now();
    try {
      await this.prisma.$transaction(async (tx) => {
        const created = await tx.refreshToken.create({
          data: this.tokenRow(row.user, row.familyId, token, now),
        });
        // Only one request can mark the old token replaced; a concurrent one updates no row.
        const { count } = await tx.refreshToken.updateMany({
          where: { id: row.id, replacedAt: null, revokedAt: null },
          data: { replacedAt: now, replacedById: created.id },
        });
        if (count !== 1) throw new LostRotation();
      });
    } catch (error) {
      if (!(error instanceof LostRotation)) throw error;
      const current = await this.findToken(presented);
      if (!current) throw new AppError('UNAUTHENTICATED', 'Sign in again.');
      await this.assertUsable(current);
      throw new AppError('REFRESH_RACE', 'Another tab refreshed this session. Retry once.');
    }
    return { body: this.sessionBody(row.user), refreshToken: token };
  }

  /**
   * Revokes the family of the token in the caller's slot cookie, and nothing else (the fix for v1
   * S2, whose logout cleared every user's token). Without a known token there is nothing to revoke.
   */
  async logout(presented: string | undefined): Promise<void> {
    const row = await this.findToken(presented);
    if (!row) return;
    await this.revokeFamily(row);
  }

  private async findToken(
    presented: string | undefined,
  ): Promise<(RefreshToken & { user: User }) | null> {
    if (!presented) return null;
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(presented) },
      include: { user: true },
    });
  }

  /** Throws unless the token may be rotated now. On reuse, revokes the family first. */
  private async assertUsable(row: RefreshToken): Promise<void> {
    const now = this.clock.now().getTime();
    if (row.revokedAt === null && row.replacedAt === null) {
      if (row.expiresAt.getTime() <= now) throw new AppError('UNAUTHENTICATED', 'Sign in again.');
      return;
    }
    if (
      row.revokedAt === null &&
      row.replacedAt &&
      now - row.replacedAt.getTime() < REFRESH_RACE_GRACE_MS
    )
      throw new AppError('REFRESH_RACE', 'Another tab refreshed this session. Retry once.');
    await this.revokeFamily(row);
    throw new AppError('REFRESH_REUSED', 'This session was signed out. Sign in again.');
  }

  private async revokeFamily(row: Pick<RefreshToken, 'familyId' | 'userId'>): Promise<void> {
    // Both filters are non-null strings read from the row: Prisma drops `undefined` filters, which
    // is how v1's logout matched every user (S2).
    if (!row.familyId || !row.userId) throw new Error('A refresh token row lacks its family.');
    await this.prisma.refreshToken.updateMany({
      where: { familyId: row.familyId, userId: row.userId, revokedAt: null },
      data: { revokedAt: this.clock.now() },
    });
  }

  private async issue(user: User, familyId: string): Promise<IssuedSession> {
    const token = newRefreshToken();
    await this.prisma.refreshToken.create({
      data: this.tokenRow(user, familyId, token, this.clock.now()),
    });
    return { body: this.sessionBody(user), refreshToken: token };
  }

  private tokenRow(user: User, familyId: string, token: string, now: Date) {
    return {
      id: randomUUID(),
      userId: user.id,
      familyId,
      tokenHash: hashRefreshToken(token),
      expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      createdAt: now,
    };
  }

  private sessionBody(user: User): SessionResponse {
    return {
      accessToken: this.accessTokens.sign({ userId: user.id, role: user.role, sandboxId: null }),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: toMe(user),
    };
  }
}

function newRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

function assertSlotRole(slot: Slot, user: User): void {
  if (user.role !== SLOT_ROLES[slot])
    throw new AppError(
      'SLOT_ROLE_MISMATCH',
      `The ${slot} slot accepts only ${SLOT_ROLES[slot]} accounts.`,
    );
}
