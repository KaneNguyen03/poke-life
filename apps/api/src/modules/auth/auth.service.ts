import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  SLOT_ROLES,
  type LoginBody,
  type RegisterBody,
  type SessionResponse,
  type Slot,
} from '@poke-life/contracts';
import type { Prisma, RefreshToken, User } from '@prisma/client';
import { argon2id, hash, verify, type HashOptions } from 'argon2';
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

/** argon2id at 64 MiB, 3 passes, 4 lanes: RFC 9106's second recommended setting (design §6.2). */
export const ARGON2_OPTIONS = {
  type: argon2id,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 4,
} as const satisfies HashOptions;

/** Lets a sign-in for an unknown email cost one argon2 verify too, so timing does not tell. */
export const DUMMY_HASH = hash('not-a-password-of-anyone', ARGON2_OPTIONS);

type Tx = Prisma.TransactionClient;
type Verdict = 'rotate' | 'reuse' | AppError;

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
    const passwordHash = await hash(body.password, ARGON2_OPTIONS);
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
    await this.assertSandboxLive(this.prisma, user);
    return this.issue(user, randomUUID());
  }

  /**
   * Signs a user the caller has already chosen in to one slot, without a password: the
   * `SESSION_ISSUER` the demo module uses (design §6.5). The same slot and sandbox rules apply.
   */
  async issueFor(slot: Slot, userId: string): Promise<IssuedSession> {
    const user = await this.users.findById(userId);
    if (!user) throw unauthenticated();
    assertSlotRole(slot, user);
    await this.assertSandboxLive(this.prisma, user);
    return this.issue(user, randomUUID());
  }

  /**
   * Rotates the slot's refresh token (design §6.2):
   * - an unknown or expired token is 401 `UNAUTHENTICATED`;
   * - a token replaced less than 10 s ago is 409 `REFRESH_RACE`, and nothing is revoked;
   * - a token replaced earlier, or revoked, is reuse: the family is revoked, 401 `REFRESH_REUSED`;
   * - a demo guest's token is refused from the sandbox's `expiresAt` on: 401 `SANDBOX_EXPIRED`
   *   (design §6.5). The cleanup waits 15 minutes past `expiresAt`, so no access token outlives it.
   *
   * The decision and the write happen under the family lock (`lockFamily`), so they see every
   * earlier rotation and revocation of the family, and none can run in between.
   */
  async refresh(slot: Slot, presented: string | undefined): Promise<IssuedSession> {
    const found = await this.findToken(presented);
    if (!found) throw new AppError('UNAUTHENTICATED', 'Sign in again.');
    const token = newRefreshToken();
    const result = await this.prisma.$transaction(async (tx) => {
      if (!(await lockFamily(tx, found.familyId))) return { verdict: unauthenticated() };
      // Read again under the lock: this statement sees everything the lock's earlier holders did.
      const row = await tx.refreshToken.findUnique({
        where: { id: found.id },
        include: { user: true },
      });
      if (!row) return { verdict: unauthenticated() };
      const now = this.clock.now();
      const verdict = this.judge(row, now);
      if (verdict === 'reuse') await revokeFamilyLocked(tx, row, now);
      if (verdict !== 'rotate') return { verdict };
      if (row.user.role !== SLOT_ROLES[slot]) return { verdict: slotMismatch(slot) };
      if (!(await this.sandboxLive(tx, row.user, now))) return { verdict: sandboxExpired() };
      const created = await tx.refreshToken.create({
        data: this.tokenRow(row.user, row.familyId, token, now),
      });
      await tx.refreshToken.update({
        where: { id: row.id },
        data: { replacedAt: now, replacedById: created.id },
      });
      return { verdict, user: row.user };
    });
    // A reuse verdict commits its revocation before the 401 goes out.
    if (result.verdict === 'reuse')
      throw new AppError('REFRESH_REUSED', 'This session was signed out. Sign in again.');
    if (result.verdict instanceof AppError) throw result.verdict;
    if (!result.user) throw unauthenticated();
    return { body: this.sessionBody(result.user), refreshToken: token };
  }

  /**
   * Revokes the family of the token in the caller's slot cookie, and nothing else (the fix for v1
   * S2, whose logout cleared every user's token). Without a known token there is nothing to revoke.
   */
  async logout(presented: string | undefined): Promise<void> {
    const row = await this.findToken(presented);
    if (!row) return;
    await this.prisma.$transaction(async (tx) => {
      if (await lockFamily(tx, row.familyId)) await revokeFamilyLocked(tx, row, this.clock.now());
    });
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

  /** False for a demo guest whose sandbox has reached `expiresAt` (or is gone); true otherwise. */
  private async sandboxLive(
    db: Tx,
    user: Pick<User, 'sandboxId'>,
    now: Date = this.clock.now(),
  ): Promise<boolean> {
    if (user.sandboxId === null) return true;
    const sandbox = await db.sandbox.findUnique({ where: { id: user.sandboxId } });
    return sandbox !== null && sandbox.expiresAt.getTime() > now.getTime();
  }

  private async assertSandboxLive(db: Tx, user: Pick<User, 'sandboxId'>): Promise<void> {
    if (!(await this.sandboxLive(db, user))) throw sandboxExpired();
  }

  /** What a presented token allows, judged under the family lock. */
  private judge(row: RefreshToken, now: Date): Verdict {
    if (row.revokedAt !== null) return 'reuse';
    if (row.replacedAt !== null)
      return now.getTime() - row.replacedAt.getTime() < REFRESH_RACE_GRACE_MS
        ? new AppError('REFRESH_RACE', 'Another tab refreshed this session. Retry once.')
        : 'reuse';
    if (row.expiresAt.getTime() <= now.getTime()) return unauthenticated();
    return 'rotate';
  }

  /** Starts a family. Its first token's id is the family id: the row `lockFamily` locks. */
  private async issue(user: User, familyId: string): Promise<IssuedSession> {
    const token = newRefreshToken();
    await this.prisma.refreshToken.create({
      data: { ...this.tokenRow(user, familyId, token, this.clock.now()), id: familyId },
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
      // A sandbox admin signed with a null `sbx` would pass as a real admin in the policy guard
      // and in scopeFor, so the claim always comes from the user row.
      accessToken: this.accessTokens.sign({
        userId: user.id,
        role: user.role,
        sandboxId: user.sandboxId,
      }),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: toMe(user),
    };
  }
}

function newRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

function assertSlotRole(slot: Slot, user: User): void {
  if (user.role !== SLOT_ROLES[slot]) throw slotMismatch(slot);
}

function slotMismatch(slot: Slot): AppError {
  return new AppError(
    'SLOT_ROLE_MISMATCH',
    `The ${slot} slot accepts only ${SLOT_ROLES[slot]} accounts.`,
  );
}

function sandboxExpired(): AppError {
  return new AppError('SANDBOX_EXPIRED', 'This demo has expired. Start a new one.');
}

function unauthenticated(): AppError {
  return new AppError('UNAUTHENTICATED', 'Sign in again.');
}

/**
 * Takes the family lock: a row lock on the family's first token, whose id is the family id
 * (`issue`). Every write to a family (rotation and revocation) runs inside a transaction that
 * takes this lock first, so writes to one family run one at a time, each seeing the ones before.
 * False when the family has no first row, which only a deleted user leaves; callers fail closed.
 */
async function lockFamily(tx: Tx, familyId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM refresh_tokens WHERE id = ${familyId}::uuid FOR UPDATE`;
  return rows.length === 1;
}

/**
 * Revokes every token of the family. Call only while holding `lockFamily`: no rotation can then
 * insert a token this statement does not see. Both filters are non-null strings read from the row;
 * Prisma drops `undefined` filters, which is how v1's logout matched every user (S2).
 */
async function revokeFamilyLocked(
  tx: Tx,
  row: Pick<RefreshToken, 'familyId' | 'userId'>,
  now: Date,
): Promise<void> {
  if (!row.familyId || !row.userId) throw new Error('A refresh token row lacks its family.');
  await tx.refreshToken.updateMany({
    where: { familyId: row.familyId, userId: row.userId, revokedAt: null },
    data: { revokedAt: now },
  });
}
