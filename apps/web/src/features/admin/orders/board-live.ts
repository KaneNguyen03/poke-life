import {
  ORDER_UPDATED,
  orderSchema,
  orderUpdatedSchema,
  type OrderStatusView,
} from '@poke-life/contracts';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../../../shared/api/client.js';
import { subscribe } from '../../../shared/realtime/realtime.js';
import { retryOnlyServerErrors } from '../../orders/OrderPlacedPage.js';

export const BOARD_COLUMNS = [
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const satisfies readonly OrderStatusView[];

export const boardQuery = (client: Pick<ApiClient, 'request'>, viewer: string) =>
  queryOptions({
    queryKey: ['admin-orders', viewer],
    queryFn: () =>
      Promise.all(
        BOARD_COLUMNS.map((status) =>
          client.request(`/admin/orders?status=${status}`, orderSchema.array()),
        ),
      ),
    retry: retryOnlyServerErrors,
  });

export function followBoard(
  client: ApiClient,
  queryClient: QueryClient,
  viewer: string,
): () => void {
  const { queryKey } = boardQuery(client, viewer);
  const fetchAgain = () => {
    void queryClient
      .cancelQueries({ queryKey })
      .then(() => queryClient.invalidateQueries({ queryKey }));
  };
  return subscribe(client, ORDER_UPDATED, orderUpdatedSchema, {
    onEvent: fetchAgain,
    onConnect: fetchAgain,
  });
}
