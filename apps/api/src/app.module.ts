import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { HttpModule } from './modules/http/http.module.js';

@Module({ imports: [HttpModule, HealthModule] })
export class AppModule {}
