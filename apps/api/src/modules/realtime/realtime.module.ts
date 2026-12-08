import { Module } from '@nestjs/common';
import { OrderEventsModule } from '../../common/order-events.js';
import { ConfigModule } from '../config/config.module.js';
import { RealtimeGateway } from './realtime.gateway.js';

@Module({
  imports: [ConfigModule, OrderEventsModule],
  providers: [RealtimeGateway],
})
export class RealtimeModule {}
