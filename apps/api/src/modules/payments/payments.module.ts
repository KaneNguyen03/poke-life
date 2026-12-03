import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PaymentExpiry } from './payment-expiry.js';
import { PaymentExpiryScheduler } from './payment-expiry.scheduler.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [PrismaModule, OrdersModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentExpiry, PaymentExpiryScheduler],
})
export class PaymentsModule {}
