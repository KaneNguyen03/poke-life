import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { DemoModule } from './modules/demo/demo.module.js';
import { HttpModule } from './modules/http/http.module.js';
import { OpenApiModule } from './openapi/openapi.module.js';

@Module({
  imports: [HttpModule, AuthModule, DemoModule, CatalogModule, HealthModule, OpenApiModule],
})
export class AppModule {}
