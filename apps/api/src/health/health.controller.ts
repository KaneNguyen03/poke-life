import { Controller, Get } from '@nestjs/common';

/** Liveness: answers as long as the process is up. Readiness (`/readyz`) arrives with the database. */
@Controller()
export class HealthController {
  @Get('healthz')
  healthz(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
