import { describe, expect, it } from 'vitest';
import { clientKeyOf, resolveClientKey } from './client-ip.js';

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

  it('keys two IPv6 addresses in one /64 together, and two in different /64s apart', () => {
    const key = (ip: string) => resolveClientKey(PROXY, ip, trusted);
    expect(key('2001:db8:1:2::1')).toEqual({ kind: 'ip', ip: '2001:db8:1:2::/64' });
    expect(key('2001:db8:1:2:ffff:ffff:ffff:ffff')).toEqual(key('2001:db8:1:2::1'));
    expect(key('2001:db8:1:3::1')).not.toEqual(key('2001:db8:1:2::1'));
  });

  it('keys one IPv6 address the same however it is written', () => {
    expect(clientKeyOf('2001:DB8:0:0::1')).toBe(clientKeyOf('2001:db8::1'));
    expect(clientKeyOf('2001:db8::1')).toBe('2001:db8::/64');
  });

  it('keys an IPv4-mapped IPv6 address as its IPv4 address, in either spelling', () => {
    expect(clientKeyOf('::ffff:198.51.100.1')).toBe('198.51.100.1');
    expect(clientKeyOf('::ffff:c633:6401')).toBe('198.51.100.1');
  });

  it('keys an untrusted IPv6 peer by its /64 too', () => {
    expect(resolveClientKey('2001:db8:9:9::5', undefined, trusted)).toEqual({
      kind: 'ip',
      ip: '2001:db8:9:9::/64',
    });
  });
});
