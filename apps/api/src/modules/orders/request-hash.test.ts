import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { requestHash } from './request-hash.js';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('requestHash', () => {
  it('is the sha256 hex of the body as JSON with its keys sorted at every depth', () => {
    expect(requestHash({ b: 1, a: [{ d: 'x', c: null }] })).toBe(
      sha256('{"a":[{"c":null,"d":"x"}],"b":1}'),
    );
  });

  it('ignores key order and absent optional keys, and keeps array order', () => {
    expect(requestHash({ a: 1, b: { c: 2, d: 3 } })).toBe(
      requestHash({ b: { d: 3, c: 2 }, a: 1, note: undefined }),
    );
    expect(requestHash({ lines: [1, 2] })).not.toBe(requestHash({ lines: [2, 1] }));
    expect(requestHash({ quantity: 1 })).not.toBe(requestHash({ quantity: 2 }));
  });
});
