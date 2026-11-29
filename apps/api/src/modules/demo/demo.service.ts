import { randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma, type Sandbox } from '@prisma/client';
import { argon2id, hash } from 'argon2';
import type { Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { Clock } from '../../common/clock.js';
import { AppConfig } from '../config/app-config.js';
import type { ClientKey } from '../http/client-ip.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { sandboxIpHash } from './ip-hash.js';
import { MAX_LIVE_SANDBOXES, SANDBOX_TTL_MS, SEED_SANDBOX_ID } from './sandbox.constants.js';

/** Advisory-lock key that serialises the capacity check and the insert of new sandboxes. */
const CAPACITY_LOCK = 0x706f6b6501n;

/**
 * Guest passwords are 256 random bits that nobody ever sees, so the hash need not slow down a
 * guess; these are OWASP's minimum argon2id settings, a quarter of the sign-in cost per guest.
 */
async function guestPasswordHash(): Promise<string> {
  return hash(randomBytes(32).toString('base64url'), {
    type: argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
}

/** Owns `Sandbox` (design §6.5, §6.6). */
@Injectable()
export class DemoService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(UsersService) private readonly users: UsersService,
    @Inject(AppConfig) private readonly config: AppConfig,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  /**
   * Creates a sandbox with a guest customer and a guest admin, and returns the customer's id. At
   * most `MAX_LIVE_SANDBOXES` are alive at once: past that, 503 `DEMO_FULL` with a `Retry-After`
   * of the time until the next one expires. The count and the insert run under one lock, so
   * concurrent calls cannot overshoot the limit.
   */
  async createSandbox(client: ClientKey): Promise<{ sandbox: Sandbox; customerId: string }> {
    const [customerHash, adminHash] = await Promise.all([guestPasswordHash(), guestPasswordHash()]);
    const tag = randomBytes(8).toString('hex');
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CAPACITY_LOCK}::bigint)`;
      const now = this.clock.now();
      const alive: Prisma.SandboxWhereInput = {
        expiresAt: { gt: now },
        id: { not: SEED_SANDBOX_ID },
      };
      if ((await tx.sandbox.count({ where: alive })) >= MAX_LIVE_SANDBOXES) {
        const next = await tx.sandbox.aggregate({ where: alive, _min: { expiresAt: true } });
        const waitMs = (next._min.expiresAt?.getTime() ?? now.getTime()) - now.getTime();
        const retryAfter = Math.max(60, Math.ceil(waitMs / 1000));
        throw new AppError('DEMO_FULL', 'The demo is full right now. Try again later.', {
          headers: { 'Retry-After': String(retryAfter) },
        });
      }
      const sandbox = await tx.sandbox.create({
        data: {
          id: randomUUID(),
          ipHash: sandboxIpHash(this.config.env.JWT_SECRET, client),
          expiresAt: new Date(now.getTime() + SANDBOX_TTL_MS),
          createdAt: now,
        },
      });
      const [customer] = await this.users.createSandboxGuests(tx, sandbox.id, [
        {
          email: `guest-${tag}@sandbox.invalid`,
          name: 'Demo guest',
          role: 'CUSTOMER',
          passwordHash: customerHash,
        },
        {
          email: `admin-${tag}@sandbox.invalid`,
          name: 'Demo admin',
          role: 'ADMIN',
          passwordHash: adminHash,
        },
      ]);
      if (!customer) throw new Error('The sandbox guests were not created.');
      return { sandbox, customerId: customer.id };
    });
  }

  /**
   * The admin of the caller's own sandbox, for `admin-session`. Only a sandbox's guest customer may
   * ask (403 `FORBIDDEN` for a real customer, any admin, or anyone outside a sandbox), and only
   * before the sandbox expires (401 `SANDBOX_EXPIRED`). The sandbox comes from the caller's signed
   * `sbx` claim, never from input.
   */
  async adminOfCallersSandbox(actor: Actor): Promise<string> {
    if (actor.role !== 'CUSTOMER' || actor.sandboxId === null)
      throw new AppError('FORBIDDEN', 'Only a demo guest can open the demo admin view.');
    const sandbox = await this.prisma.sandbox.findUnique({
      where: { id: actor.sandboxId },
      include: { users: { where: { role: 'ADMIN' }, select: { id: true } } },
    });
    if (!sandbox || sandbox.expiresAt.getTime() <= this.clock.now().getTime())
      throw new AppError('SANDBOX_EXPIRED', 'This demo has expired. Start a new one.');
    const [admin] = sandbox.users;
    if (!admin) throw new Error(`Sandbox ${sandbox.id} has no admin.`);
    return admin.id;
  }
}
