import { describe, expect, it } from 'vitest';
import { clientKeyOf } from '../http/client-ip.js';
import { sandboxIpHash } from './ip-hash.js';

const SECRET = 'unit-test-secret-that-is-long-enough';
const key = (ip: string) => ({ kind: 'ip', ip: clientKeyOf(ip) }) as const;

describe('sandboxIpHash', () => {
  it('stores an HMAC of the client key, never the address', () => {
    const hash = sandboxIpHash(SECRET, key('198.51.100.7'));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain('198.51.100.7');
    expect(sandboxIpHash(SECRET, key('198.51.100.8'))).not.toBe(hash);
    expect(sandboxIpHash('another-secret-that-is-long-enough!!', key('198.51.100.7'))).not.toBe(
      hash,
    );
  });

  it('keys an IPv6 client by its /64, as the rate limiter does', () => {
    expect(sandboxIpHash(SECRET, key('2001:db8:1:2::1'))).toBe(
      sandboxIpHash(SECRET, key('2001:db8:1:2:ffff::9')),
    );
    expect(sandboxIpHash(SECRET, key('2001:db8:1:3::1'))).not.toBe(
      sandboxIpHash(SECRET, key('2001:db8:1:2::1')),
    );
  });
});
