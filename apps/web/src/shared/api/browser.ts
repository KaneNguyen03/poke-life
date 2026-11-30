import type { Slot } from '@poke-life/contracts';
import { createApiClient, resolveApiOrigin, type ApiClient, type OpenChannel } from './client.js';

const openBroadcastChannel: OpenChannel = (name, onMessage) => {
  const channel = new BroadcastChannel(name);
  channel.addEventListener('message', (event: MessageEvent<unknown>) => {
    onMessage(event.data);
  });
  return {
    post: (message) => {
      channel.postMessage(message);
    },
    close: () => {
      channel.close();
    },
  };
};

const clients = new Map<Slot, ApiClient>();

export function clientFor(slot: Slot): ApiClient {
  let client = clients.get(slot);
  if (!client) {
    client = createApiClient({
      slot,
      origin: resolveApiOrigin(import.meta.env.VITE_API_ORIGIN),
      fetch: (input, init) => fetch(input, init),
      locks: { request: (name, task) => navigator.locks.request(name, task) },
      openChannel: openBroadcastChannel,
      now: () => Date.now(),
    });
    clients.set(slot, client);
  }
  return client;
}
