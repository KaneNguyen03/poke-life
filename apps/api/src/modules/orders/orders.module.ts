import { Module } from '@nestjs/common';
import { OrderEventsModule } from '../../common/order-events.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminOrdersController } from './admin-orders.controller.js';
import { OrderPlacement } from './order-placement.js';
import { OrderWatchModule } from './order-watch-scope.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [PrismaModule, CatalogModule, OrderEventsModule, OrderWatchModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService, OrderPlacement],
  exports: [OrdersService],
})
export class OrdersModule {}
