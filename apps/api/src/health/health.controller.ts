import { Controller, Get, HttpException, HttpStatus, Inject } from '@nestjs/common';
import { healthResponseSchema, type HealthResponse } from '@poke-life/contracts';
import { PrismaService } from '../modules/prisma/prisma.service.js';

/** How long the database has to answer before `/readyz` reports it unavailable (design §6.1). */
export const READY_TIMEOUT_MS = 1000;

export interface ReadyResponse {
  status: 'ok' | 'unavailable';
}

@Controller()
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Liveness: answers as long as the process is up. */
  @Get('healthz')
  healthz(): HealthResponse {
    return healthResponseSchema.parse({ status: 'ok' });
  }

  /** Readiness: 200 when the database answers `select 1` within 1 s, 503 otherwise. */
  @Get('readyz')
  async readyz(): Promise<ReadyResponse> {
    if (await this.databaseAnswers()) return { status: 'ok' };
    const body: ReadyResponse = { status: 'unavailable' };
    throw new HttpException(body, HttpStatus.SERVICE_UNAVAILABLE);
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
