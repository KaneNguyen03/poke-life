import { Controller, Get } from '@nestjs/common';
import { healthResponseSchema, type HealthResponse } from '@poke-life/contracts';

/** Liveness: answers as long as the process is up. Readiness (`/readyz`) arrives with the database. */
@Controller()
export class HealthController {
  @Get('healthz')
  healthz(): HealthResponse {
    return healthResponseSchema.parse({ status: 'ok' });
  }
}
