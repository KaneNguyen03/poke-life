import {
  adminOrderPageQuerySchema,
  idParamsSchema,
  orderPageQuerySchema,
  placeOrderBodySchema,
  transitionBodySchema,
} from '@poke-life/contracts';
import { zodDto } from '../../common/zod-dto.js';

export class OrderIdParams extends zodDto(idParamsSchema) {}
export class PlaceOrderBody extends zodDto(placeOrderBodySchema) {}
export class OrderPageQuery extends zodDto(orderPageQuerySchema) {}
export class AdminOrderPageQuery extends zodDto(adminOrderPageQuerySchema) {}
export class TransitionBody extends zodDto(transitionBodySchema) {}
