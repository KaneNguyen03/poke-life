import { describe, expect, it } from 'vitest';
import { resolveClientKey } from './client-ip.js';

const PROXY = '172.30.0.2';
const trusted = new Set([PROXY]);

describe('resolveClientKey (design §6.1)', () => {
  it('peer in the list with the header: the header', () => {
    expect(resolveClientKey(PROXY, '198.51.100.1', trusted)).toEqual({
      kind: 'ip',
      ip: '198.51.100.1',
    });
  });

  it('peer in the list without the header: the shared strict bucket', () => {
    expect(resolveClientKey(PROXY, undefined, trusted)).toEqual({ kind: 'shared' });
    expect(resolveClientKey(PROXY, 'not-an-ip', trusted)).toEqual({ kind: 'shared' });
  });

  it('peer not in the list with the header: the peer, header ignored', () => {
    expect(resolveClientKey('203.0.113.9', '198.51.100.1', trusted)).toEqual({
      kind: 'ip',
      ip: '203.0.113.9',
    });
  });

  it('empty list: the peer', () => {
    expect(resolveClientKey('127.0.0.1', '198.51.100.1', new Set())).toEqual({
      kind: 'ip',
      ip: '127.0.0.1',
    });
  });

  it('treats an IPv4-mapped IPv6 peer as its IPv4 address', () => {
    expect(resolveClientKey(`::ffff:${PROXY}`, '198.51.100.1', trusted)).toEqual({
      kind: 'ip',
      ip: '198.51.100.1',
    });
  });
});
