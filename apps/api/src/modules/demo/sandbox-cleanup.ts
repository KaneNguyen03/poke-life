import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SANDBOX_CLEANUP_DELAY_MS, SEED_SANDBOX_ID } from './sandbox.constants.js';

/** Advisory-lock key that makes overlapping cleanup runs take turns. */
const CLEANUP_LOCK = 0x706f6b6502n;

export interface CleanupResult {
  /** Sandboxes whose `expiresAt` was before this were deleted. */
  cutoff: Date;
  deleted: number;
}

/**
 * Deletes demo sandboxes that expired strictly more than 15 minutes ago (design §6.5). The delete
 * cascades to their guest users, those users' refresh tokens and orders, and the orders' children
 * (design §5.2). It deletes nothing else: only rows of the `sandboxes` table, never the seed
 * sandbox, so real users (no sandbox) and the catalog are out of its reach.
 *
 * Overlapping runs take turns on a transaction-scoped advisory lock: the second waits for the first
 * to commit, then deletes whatever is left past its own cutoff, usually nothing. Each sandbox is
 * deleted exactly once, and the two runs cannot deadlock on each other's cascades.
 *
 * Run hourly by `cleanup.command.ts` (the timer arrives with plan PR 21b).
 */
@Injectable()
export class SandboxCleanup {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async run(): Promise<CleanupResult> {
    const cutoff = new Date(this.clock.now().getTime() - SANDBOX_CLEANUP_DELAY_MS);
    const deleted = await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CLEANUP_LOCK}::bigint)`;
        const result = await tx.sandbox.deleteMany({
          where: { expiresAt: { lt: cutoff }, id: { not: SEED_SANDBOX_ID } },
        });
        return result.count;
      },
      { maxWait: 10_000, timeout: 120_000 },
    );
    return { cutoff, deleted };
  }
}
