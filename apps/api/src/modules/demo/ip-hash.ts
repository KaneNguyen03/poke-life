import { createHmac } from 'node:crypto';
import type { ClientKey } from '../http/client-ip.js';

const LABEL = 'poke-life/sandbox-ip-hash/v1';

export function sandboxIpHash(jwtSecret: string, client: ClientKey): string {
  const key = createHmac('sha256', jwtSecret).update(LABEL).digest();
  const subject = client.kind === 'ip' ? `ip:${client.ip}` : 'shared';
  return createHmac('sha256', key).update(subject).digest('hex');
}
