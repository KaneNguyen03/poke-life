import { ORDER_UPDATED, orderUpdatedSchema } from '@poke-life/contracts';
import type { QueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../../shared/api/client.js';
import { subscribe } from '../../shared/realtime/realtime.js';
import { orderQuery } from './OrderPlacedPage.js';
import { historyQuery } from './OrdersPage.js';

/**
 * Keeps the shown order current (design §8): `order.updated` for it, and every (re)connection, mark
 * the order and the history stale, and the page's own query fetches again. The event's data never
 * goes into the cache.
 */
export function followOrder(
  client: ApiClient,
  queryClient: QueryClient,
  viewer: string,
  orderId: string,
): () => void {
  const order = { queryKey: orderQuery(client, viewer, orderId).queryKey };
  const fetchAgain = () => {
    void queryClient.cancelQueries(order).then(() => queryClient.invalidateQueries(order));
    void queryClient.invalidateQueries({ queryKey: historyQuery(client, viewer).queryKey });
  };
  return subscribe(client, ORDER_UPDATED, orderUpdatedSchema, {
    onEvent: (update) => {
      if (update.id === orderId) fetchAgain();
    },
    onConnect: fetchAgain,
  });
}
