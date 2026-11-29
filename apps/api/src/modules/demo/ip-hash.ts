import { createHmac } from 'node:crypto';
import type { ClientKey } from '../http/client-ip.js';

const LABEL = 'poke-life/sandbox-ip-hash/v1';

/**
 * What a sandbox stores of its creator's address: an HMAC-SHA256 of the client key (an IPv4
 * address, or the /64 of an IPv6 one, as the rate limiter keys it), under a key derived from
 * `JWT_SECRET` and a fixed label. Never the address itself.
 */
export function sandboxIpHash(jwtSecret: string, client: ClientKey): string {
  const key = createHmac('sha256', jwtSecret).update(LABEL).digest();
  const subject = client.kind === 'ip' ? `ip:${client.ip}` : 'shared';
  return createHmac('sha256', key).update(subject).digest('hex');
}
