import { isIP } from 'node:net';

/** Header Cloudflare sets to the visitor's address. */
export const CLIENT_IP_HEADER = 'cf-connecting-ip';

/**
 * The key a client is rate-limited under (design §6.1):
 * - `ip`: a known client address;
 * - `shared`: a trusted proxy sent no usable header, so every such request shares one bucket
 *   with the strictest limit.
 */
export type ClientKey = { kind: 'ip'; ip: string } | { kind: 'shared' };

/** `::ffff:127.0.0.1` and `127.0.0.1` are the same peer. */
export function normalizeIp(ip: string): string {
  const lower = ip.trim().toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  return mapped?.[1] ?? lower;
}

/**
 * Trusts `CF-Connecting-IP` only when the TCP peer is a trusted proxy. Loopback is never trusted
 * implicitly: a published port reaches a container from the bridge gateway, not from loopback.
 */
export function resolveClientKey(
  peer: string | undefined,
  header: string | string[] | undefined,
  trustedProxies: ReadonlySet<string>,
): ClientKey {
  const peerIp = normalizeIp(peer ?? '');
  if (!trustedProxies.has(peerIp)) return { kind: 'ip', ip: peerIp || 'unknown' };
  const value = typeof header === 'string' ? normalizeIp(header) : '';
  return isIP(value) ? { kind: 'ip', ip: value } : { kind: 'shared' };
}
