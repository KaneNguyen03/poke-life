import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminOrdersController } from './admin-orders.controller.js';
import { OrderPlacement } from './order-placement.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [PrismaModule, CatalogModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService, OrderPlacement],
  exports: [OrdersService],
})
export class OrdersModule {}
