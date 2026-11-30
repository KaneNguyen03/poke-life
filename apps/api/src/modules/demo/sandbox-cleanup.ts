import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SANDBOX_CLEANUP_DELAY_MS, SEED_SANDBOX_ID } from './sandbox.constants.js';

export const SANDBOX_CLEANUP_ADVISORY_LOCK = 0x706f6b6502n;

export interface CleanupResult {
  cutoff: Date;
  deleted: number;
}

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
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SANDBOX_CLEANUP_ADVISORY_LOCK}::bigint)`;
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
