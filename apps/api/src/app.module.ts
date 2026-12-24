import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { AiModule } from './modules/ai/ai.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { ChatModule } from './modules/chat/chat.module.js';
import { DemoModule } from './modules/demo/demo.module.js';
import { HttpModule } from './modules/http/http.module.js';
import { OpsModule } from './modules/ops/ops.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { RealtimeModule } from './modules/realtime/realtime.module.js';
import { StatsModule } from './modules/stats/stats.module.js';
import { OpenApiModule } from './openapi/openapi.module.js';

@Module({
  imports: [
    OpsModule,
    HttpModule,
    AuthModule,
    DemoModule,
    CatalogModule,
    OrdersModule,
    PaymentsModule,
    RealtimeModule,
    ChatModule,
    StatsModule,
    AiModule,
    HealthModule,
    OpenApiModule,
  ],
})
export class AppModule {}
