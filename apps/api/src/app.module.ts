import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { DemoModule } from './modules/demo/demo.module.js';
import { HttpModule } from './modules/http/http.module.js';

@Module({ imports: [HttpModule, AuthModule, DemoModule, HealthModule] })
export class AppModule {}
