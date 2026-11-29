import { isIP } from 'node:net';

/** Header Cloudflare sets to the visitor's address. */
export const CLIENT_IP_HEADER = 'cf-connecting-ip';

/**
 * The key a client is rate-limited under (design §6.1):
 * - `ip`: a known client: an IPv4 address, or the /64 prefix of an IPv6 address
 *   (`2001:db8:1:2::/64`), since every IPv6 subscriber holds at least a whole /64;
 * - `shared`: a trusted proxy sent no usable header, so every such request shares one bucket
 *   with the strictest limit.
 */
export type ClientKey = { kind: 'ip'; ip: string } | { kind: 'shared' };

/** The eight 16-bit groups of an IPv6 address, or undefined if it is not one. */
function ipv6Groups(ip: string): number[] | undefined {
  if (isIP(ip) !== 6) return undefined;
  let text = ip;
  // A dotted IPv4 tail (`::ffff:1.2.3.4`, `64:ff9b::1.2.3.4`) becomes two groups.
  const tail = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(text);
  if (tail) {
    const [a, b, c, d] = tail.slice(1).map(Number) as [number, number, number, number];
    text = `${text.slice(0, tail.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head = '', rest] = text.split('::');
  const left = head ? head.split(':') : [];
  const right = rest ? rest.split(':') : [];
  const fill = rest === undefined ? [] : Array<string>(8 - left.length - right.length).fill('0');
  return [...left, ...fill, ...right].map((group) => parseInt(group, 16));
}

/**
 * One spelling per address: lower case, IPv6 in its shortest form, and an IPv4-mapped IPv6
 * address (`::ffff:198.51.100.1`, `::ffff:c633:6401`) as its IPv4 address. Not an IP: trimmed.
 */
export function normalizeIp(ip: string): string {
  const trimmed = ip.trim().toLowerCase();
  const groups = ipv6Groups(trimmed);
  if (!groups) return trimmed;
  const [g5 = 0, g6 = 0, g7 = 0] = groups.slice(5);
  if (groups.slice(0, 5).every((g) => g === 0) && g5 === 0xffff)
    return `${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`;
  return new URL(`http://[${trimmed}]`).hostname.slice(1, -1);
}

/** The rate-limit key of one client address: IPv4 as is, IPv6 by its /64. */
export function clientKeyOf(ip: string): string {
  const normalized = normalizeIp(ip);
  const groups = ipv6Groups(normalized);
  if (!groups) return normalized;
  return (
    normalizeIp(
      `${groups
        .slice(0, 4)
        .map((g) => g.toString(16))
        .join(':')}::`,
    ) + '/64'
  );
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
  if (!trustedProxies.has(peerIp))
    return { kind: 'ip', ip: peerIp ? clientKeyOf(peerIp) : 'unknown' };
  const value = typeof header === 'string' ? header.trim() : '';
  return isIP(value) ? { kind: 'ip', ip: clientKeyOf(value) } : { kind: 'shared' };
}
