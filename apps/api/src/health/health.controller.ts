import { Controller, Get, Inject } from '@nestjs/common';
import { healthResponseSchema, type HealthResponse } from '@poke-life/contracts';
import { AppError } from '../common/app-error.js';
import { Policy } from '../common/policy.js';
import { PrismaService } from '../modules/prisma/prisma.service.js';

/** How long the database has to answer before `/readyz` reports it unavailable (design §6.1). */
export const READY_TIMEOUT_MS = 1000;

export interface ReadyResponse {
  status: 'ok';
}

@Controller()
@Policy.public()
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Liveness: answers as long as the process is up. */
  @Get('healthz')
  healthz(): HealthResponse {
    return healthResponseSchema.parse({ status: 'ok' });
  }

  /** Readiness: 200 when the database answers `select 1` within 1 s, 503 `UNAVAILABLE` otherwise. */
  @Get('readyz')
  async readyz(): Promise<ReadyResponse> {
    if (await this.databaseAnswers()) return { status: 'ok' };
    throw new AppError('UNAVAILABLE', 'The database does not answer.');
  }

  private async databaseAnswers(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(resolve, READY_TIMEOUT_MS, false);
    });
    const query = this.prisma.$queryRaw`select 1`.then(
      () => true,
      () => false,
    );
    try {
      return await Promise.race([query, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
