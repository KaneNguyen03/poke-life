import type { Slot } from '@poke-life/contracts';
import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient, SessionState } from '../../shared/api/client.js';
import { slotForPath } from '../../shared/api/slot.js';

export function useSlot(): Slot {
  return slotForPath(useLocation().pathname);
}

export function useSlotClient(): ApiClient {
  return clientFor(useSlot());
}

export function useSession(client: ApiClient): SessionState {
  useEffect(() => {
    void client.restore();
  }, [client]);
  return useSyncExternalStore(client.subscribe, client.getState);
}
